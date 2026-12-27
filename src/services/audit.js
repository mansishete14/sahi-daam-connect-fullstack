const db = require('../../db');

async function logAudit({ actorId = null, actorRole = null, action, entityType, entityId, details = {} }) {
  try {
    await db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [actorId, actorRole, action, entityType, String(entityId), JSON.stringify(details)],
    );
  } catch (err) {
    // Audit failures should not break primary flow, but must be logged.
    console.error('Audit log insert failed:', err.message);
  }
}

module.exports = { logAudit };
