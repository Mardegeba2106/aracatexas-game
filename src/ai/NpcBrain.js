import { findNearestNode, findPath } from "./navigation.js";

export const NPC_STATE = Object.freeze({
  IDLE: "idle",
  MOVING: "moving",
  WAITING: "waiting",
  REACTING: "reacting",
  UNREACHABLE: "unreachable",
  STUCK: "stuck"
});

const DEFAULTS = Object.freeze({
  speed: 42,
  radius: 7,
  arrivalRadius: 9,
  maxSnapDistance: 160,
  thinkIntervalMs: 250,
  noticeRadius: 88,
  reactionMs: 950,
  reactionCooldownMs: 3200,
  patrolWaitMs: 650,
  stuckAfterMs: 1300
});

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function distanceToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq > 1e-9
    ? clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSq, 0, 1)
    : 0;
  return Math.hypot(point.x - (start.x + dx * t), point.y - (start.y + dy * t));
}

function preferredAvoidanceSide(id) {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return hash & 1 ? 1 : -1;
}
const idOf = value => String(value);

function normalizeMinute(value) {
  return ((Math.floor(value) % 1440) + 1440) % 1440;
}

function scheduleContains(entry, minute) {
  const from = normalizeMinute(entry.fromMinute);
  const to = normalizeMinute(entry.toMinute);
  return from <= to
    ? minute >= from && minute < to
    : minute >= from || minute < to;
}

function findActiveRoutine(schedule, worldTimeMinutes) {
  if (!Array.isArray(schedule) || !Number.isFinite(worldTimeMinutes)) return null;
  const minute = normalizeMinute(worldTimeMinutes);
  return schedule.find(entry => scheduleContains(entry, minute)) || null;
}

function facingFromVector(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

function stableRoutineKey(entry) {
  return entry
    ? String(entry.id ?? `${entry.fromMinute}:${entry.toMinute}:${entry.nodeId}`)
    : null;
}

function setGoal(brain, nodeId, graph, {
  activity = "walking",
  source = "manual",
  dwellMs = 0
} = {}) {
  if (!graph || nodeId === undefined || nodeId === null) {
    brain.path = [];
    brain.pathIndex = 0;
    brain.goalNodeId = null;
    brain.state = NPC_STATE.IDLE;
    return false;
  }

  const nearest = findNearestNode(graph, brain.position, {
    maxDistance: brain.maxSnapDistance
  });
  const targetId = idOf(nodeId);

  if (!nearest) {
    brain.path = [];
    brain.goalNodeId = targetId;
    brain.state = NPC_STATE.UNREACHABLE;
    return false;
  }

  const path = findPath(graph, nearest.node.id, targetId);
  if (!path.length) {
    brain.path = [];
    brain.pathIndex = 0;
    brain.goalNodeId = targetId;
    brain.state = NPC_STATE.UNREACHABLE;
    return false;
  }

  brain.path = path;
  brain.pathIndex = distance(brain.position, graph.nodes.get(path[0])) <= brain.arrivalRadius
    ? 1
    : 0;
  brain.segmentStart = brain.pathIndex > 0
    ? { ...graph.nodes.get(path[0]) }
    : { ...brain.position };
  brain.avoidSide = preferredAvoidanceSide(brain.id);
  brain.goalNodeId = targetId;
  brain.activity = activity;
  brain.goalSource = source;
  brain.dwellMs = Math.max(0, Number(dwellMs) || 0);
  brain.blockedMs = 0;

  if (brain.pathIndex >= brain.path.length) {
    const shouldWait = brain.dwellMs > 0 || source === "patrol";
    brain.state = shouldWait ? NPC_STATE.WAITING : NPC_STATE.IDLE;
    brain.waitRemainingMs = brain.dwellMs;
  } else {
    brain.state = NPC_STATE.MOVING;
    brain.waitRemainingMs = 0;
  }

  return true;
}

export function createNpcBrain({
  id,
  profile = "custom",
  x = 0,
  y = 0,
  speed = DEFAULTS.speed,
  radius = DEFAULTS.radius,
  arrivalRadius = DEFAULTS.arrivalRadius,
  maxSnapDistance = DEFAULTS.maxSnapDistance,
  thinkIntervalMs = DEFAULTS.thinkIntervalMs,
  noticeRadius = DEFAULTS.noticeRadius,
  responseToPlayer = "ignore",
  reactionMs = DEFAULTS.reactionMs,
  reactionCooldownMs = DEFAULTS.reactionCooldownMs,
  patrolWaitMs = DEFAULTS.patrolWaitMs,
  stuckAfterMs = DEFAULTS.stuckAfterMs,
  patrol = [],
  schedule = []
} = {}) {
  if (id === undefined || id === null || String(id).trim() === "") {
    throw new TypeError("NPC precisa de um id estável.");
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError("A posição inicial do NPC é inválida.");
  }
  if (!(speed > 0)) throw new RangeError("speed precisa ser maior que zero.");
  if (!["ignore", "greet", "alert"].includes(responseToPlayer)) {
    throw new TypeError("responseToPlayer deve ser ignore, greet ou alert.");
  }

  const normalizedSchedule = schedule.map((entry, index) => {
    if (!Number.isFinite(entry.fromMinute) || !Number.isFinite(entry.toMinute) ||
        entry.nodeId === undefined || entry.nodeId === null) {
      throw new TypeError(`Rotina ${index} precisa de fromMinute, toMinute e nodeId.`);
    }
    return Object.freeze({
      id: entry.id ?? `routine-${index}`,
      fromMinute: entry.fromMinute,
      toMinute: entry.toMinute,
      nodeId: idOf(entry.nodeId),
      activity: entry.activity || "routine",
      dwellMs: Math.max(0, Number(entry.dwellMs) || 0)
    });
  });

  return {
    id: String(id),
    profile,
    position: { x, y },
    speed,
    radius: Math.max(0, radius),
    arrivalRadius: Math.max(1, arrivalRadius),
    maxSnapDistance: Math.max(1, maxSnapDistance),
    thinkIntervalMs: Math.max(50, thinkIntervalMs),
    thinkRemainingMs: 0,
    noticeRadius: Math.max(0, noticeRadius),
    responseToPlayer,
    reactionMs: Math.max(0, reactionMs),
    reactionCooldownMs: Math.max(0, reactionCooldownMs),
    reactionRemainingMs: 0,
    reactionCooldownRemainingMs: 0,
    patrolWaitMs: Math.max(0, patrolWaitMs),
    stuckAfterMs: Math.max(100, stuckAfterMs),
    patrol: patrol.map(idOf),
    patrolIndex: 0,
    schedule: normalizedSchedule,
    activeRoutineKey: null,
    path: [],
    pathIndex: 0,
    segmentStart: { x, y },
    avoidSide: preferredAvoidanceSide(id),
    goalNodeId: null,
    goalSource: null,
    activity: "idle",
    state: NPC_STATE.IDLE,
    facing: "down",
    waitRemainingMs: 0,
    blockedMs: 0,
    lastVelocity: { x: 0, y: 0 }
  };
}

/**
 * Define manual ou emergencialmente o destino de um NPC.
 * O destino precisa existir no grafo de navegação.
 */
export function setNpcGoal(brain, nodeId, graph, options = {}) {
  return setGoal(brain, nodeId, graph, options);
}

/**
 * Atualiza decisão e deslocamento do NPC.
 *
 * context:
 * - graph: grafo criado por createNavigationGraph()
 * - worldTimeMinutes: minutos desde 00:00, usado pelas rotinas
 * - player: posição { x, y }, opcional
 * - canMove(x, y, radius): retorna false se a posição colidir
 *
 * A função é determinística: não usa relógio global, Math.random ou Phaser.
 */
export function updateNpcBrain(brain, deltaMs, context = {}) {
  if (!brain || !Number.isFinite(deltaMs)) {
    throw new TypeError("NPC e deltaMs válido são obrigatórios.");
  }

  // Permite passos maiores nos níveis distantes do LOD sem alterar o comportamento próximo.
  const dt = clamp(deltaMs, 0, 1000);
  const graph = context.graph;
  const before = { ...brain.position };

  brain.reactionCooldownRemainingMs = Math.max(
    0, brain.reactionCooldownRemainingMs - dt
  );

  // Decisões de rotina são espaçadas; movimento continua suave entre decisões.
  brain.thinkRemainingMs -= dt;
  if (brain.thinkRemainingMs <= 0) {
    brain.thinkRemainingMs += brain.thinkIntervalMs;

    const routine = findActiveRoutine(brain.schedule, context.worldTimeMinutes);
    const routineKey = stableRoutineKey(routine);

    if (routineKey !== brain.activeRoutineKey) {
      brain.activeRoutineKey = routineKey;
      if (routine) {
        setGoal(brain, routine.nodeId, graph, {
          activity: routine.activity,
          source: "schedule",
          dwellMs: routine.dwellMs
        });
      } else if (brain.schedule.length && brain.goalSource === "schedule") {
        brain.path = [];
        brain.pathIndex = 0;
        brain.goalNodeId = null;
        brain.goalSource = null;
        brain.activity = "idle";
        brain.state = NPC_STATE.IDLE;
      }
    }

    if (!routine && !brain.schedule.length && brain.patrol.length &&
        !brain.goalNodeId && brain.state !== NPC_STATE.STUCK) {
      const next = brain.patrol[brain.patrolIndex % brain.patrol.length];
      brain.patrolIndex = (brain.patrolIndex + 1) % brain.patrol.length;
      setGoal(brain, next, graph, {
        activity: "patrol",
        source: "patrol",
        dwellMs: brain.patrolWaitMs
      });
    }
  }

  // Reação social simples, sem diálogo ou inferência cara.
  const player = context.player;
  if (brain.responseToPlayer !== "ignore" &&
      Number.isFinite(player?.x) && Number.isFinite(player?.y)) {
    const playerDistance = distance(brain.position, player);
    if (playerDistance <= brain.noticeRadius &&
        brain.reactionCooldownRemainingMs <= 0 &&
        brain.state !== NPC_STATE.REACTING) {
      brain.stateBeforeReaction = brain.state;
      brain.activityBeforeReaction = brain.activity;
      brain.state = NPC_STATE.REACTING;
      brain.reactionRemainingMs = brain.reactionMs;
      brain.reactionCooldownRemainingMs = brain.reactionCooldownMs;
      brain.facing = facingFromVector(
        player.x - brain.position.x,
        player.y - brain.position.y
      );
      brain.activity = brain.responseToPlayer === "greet" ? "greeting" : "alert";
    }
  }

  if (brain.state === NPC_STATE.REACTING) {
    brain.reactionRemainingMs = Math.max(0, brain.reactionRemainingMs - dt);
    if (brain.reactionRemainingMs <= 0) {
      brain.state = brain.stateBeforeReaction || NPC_STATE.IDLE;
      brain.activity = brain.activityBeforeReaction ||
        (brain.state === NPC_STATE.MOVING ? "walking" : "idle");
      brain.stateBeforeReaction = null;
      brain.activityBeforeReaction = null;
    }
  } else if (brain.state === NPC_STATE.WAITING) {
    brain.waitRemainingMs = Math.max(0, brain.waitRemainingMs - dt);
    if (brain.waitRemainingMs <= 0) {
      if (brain.goalSource === "patrol" && brain.patrol.length) {
        const next = brain.patrol[brain.patrolIndex % brain.patrol.length];
        brain.patrolIndex = (brain.patrolIndex + 1) % brain.patrol.length;
        setGoal(brain, next, graph, {
          activity: "patrol",
          source: "patrol",
          dwellMs: brain.patrolWaitMs
        });
      } else {
        brain.state = NPC_STATE.IDLE;
      }
    }
  }

  if (brain.state === NPC_STATE.MOVING || brain.state === NPC_STATE.STUCK) {
    const targetId = brain.path[brain.pathIndex];
    const target = graph?.nodes.get(targetId);

    if (!target) {
      brain.state = NPC_STATE.UNREACHABLE;
    } else {
      const dx = target.x - brain.position.x;
      const dy = target.y - brain.position.y;
      const remaining = Math.hypot(dx, dy);

      if (remaining <= brain.arrivalRadius) {
        brain.position.x = target.x;
        brain.position.y = target.y;
        brain.segmentStart = { x: target.x, y: target.y };
        brain.pathIndex++;

        if (brain.pathIndex >= brain.path.length) {
          const shouldWait = brain.dwellMs > 0 || brain.goalSource === "patrol";
          brain.state = shouldWait ? NPC_STATE.WAITING : NPC_STATE.IDLE;
          brain.waitRemainingMs = brain.dwellMs;
        }
      } else if (dt > 0) {
        const travel = Math.min(remaining, brain.speed * dt / 1000);
        const baseAngle = Math.atan2(dy, dx);
        const canMove = typeof context.canMove === "function"
          ? context.canMove
          : () => true;
        const origin = { ...brain.position };
        const routeStart = brain.segmentStart || origin;
        const maxLateralOffset = Math.max(32, brain.radius * 4 + 8);

        const tryStep = (angle, offset = 0) => {
          const stepX = Math.cos(angle) * travel;
          const stepY = Math.sin(angle) * travel;
          let x = origin.x;
          let y = origin.y;
          let movedX = false;
          let movedY = false;

          // Mantém a mesma verificação por eixo usada pelo protagonista.
          if (Math.abs(stepX) > 1e-5 && canMove(x + stepX, y, brain.radius)) {
            x += stepX;
            movedX = true;
          }
          if (Math.abs(stepY) > 1e-5 && canMove(x, y + stepY, brain.radius)) {
            y += stepY;
            movedY = true;
          }
          if (!movedX && !movedY) return null;

          const point = { x, y };
          const lateralOffset = distanceToSegment(point, routeStart, target);
          if (lateralOffset > maxLateralOffset) return null;

          const progress = remaining - distance(point, target);
          const travelled = distance(point, origin);
          return { x, y, movedX, movedY, progress, lateralOffset, travelled, offset };
        };

        const direct = tryStep(baseAngle);
        let chosen = direct;

        if (!direct || !direct.movedX || !direct.movedY) {
          // Se o poste/árvore bloqueia a linha ideal, tenta passar por um dos lados.
          // O lado preferido é estável por NPC para evitar zigue-zague entre quadros.
          const side = brain.avoidSide || 1;
          const offsets = [
            side * 35, -side * 35,
            side * 55, -side * 55,
            side * 75, -side * 75,
            side * 88, -side * 88,
            side * 105, -side * 105
          ];
          let best = direct
            ? {
                ...direct,
                score: direct.progress * 0.6 + direct.travelled * 0.45 - direct.lateralOffset * 0.015
              }
            : null;

          for (const offset of offsets) {
            const candidate = tryStep(baseAngle + offset * Math.PI / 180, offset);
            if (!candidate) continue;
            const sideBonus = Math.sign(offset) === side ? 0.18 : 0;
            const score = candidate.progress * 0.6 + candidate.travelled * 0.45 -
              candidate.lateralOffset * 0.015 + sideBonus;
            if (!best || score > best.score) best = { ...candidate, score };
          }
          chosen = best;
        }

        if (!chosen) {
          brain.blockedMs += dt;
          if (brain.blockedMs >= brain.stuckAfterMs) {
            brain.state = NPC_STATE.STUCK;
            brain.activity = "blocked";
          }
        } else {
          brain.position.x = chosen.x;
          brain.position.y = chosen.y;
          if (chosen.offset) brain.avoidSide = Math.sign(chosen.offset);
          brain.blockedMs = 0;
          if (brain.state === NPC_STATE.STUCK) {
            brain.state = NPC_STATE.MOVING;
            brain.activity = "walking";
          }
          brain.facing = facingFromVector(
            brain.position.x - origin.x,
            brain.position.y - origin.y
          );
        }
      }
    }
  }

  const movedX = brain.position.x - before.x;
  const movedY = brain.position.y - before.y;
  brain.lastVelocity = dt > 0
    ? { x: movedX * 1000 / dt, y: movedY * 1000 / dt }
    : { x: 0, y: 0 };

  return {
    id: brain.id,
    x: brain.position.x,
    y: brain.position.y,
    state: brain.state,
    activity: brain.activity,
    facing: brain.facing,
    velocity: { ...brain.lastVelocity },
    goalNodeId: brain.goalNodeId,
    moving: brain.state === NPC_STATE.MOVING,
    blocked: brain.state === NPC_STATE.STUCK
  };
}
