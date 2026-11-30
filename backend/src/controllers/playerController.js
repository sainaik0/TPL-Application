const Player = require('../models/Player');

async function list(req, res, next) {
  try {
    const tournamentId = req.query.tournamentId ? Number(req.query.tournamentId) : null;
    const teamId = req.query.teamId ? Number(req.query.teamId) : null;
    const role = req.query.role || null;
    const search = req.query.search ? String(req.query.search).trim() : null;

    const players = await Player.findAll({ tournamentId, teamId, role, search });
    res.json({ players });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ message: 'Player not found.' });
    }
    res.json({ player });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { teamId, name, jerseyNumber, role = 'Batsman', badgeColor } = req.body;
    if (!teamId || !name || jerseyNumber === undefined || jerseyNumber === '') {
      return res.status(400).json({ message: 'Player name, team, and jersey number are required.' });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;
    const player = await Player.create({
      teamId: Number(teamId),
      name: String(name).trim(),
      jerseyNumber: Number(jerseyNumber),
      role,
      photoUrl,
      badgeColor,
    });
    res.status(201).json({ player });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const existing = await Player.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Player not found.' });
    }
    const { teamId, name, jerseyNumber, role, badgeColor } = req.body;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : undefined;

    const player = await Player.update(req.params.id, {
      teamId: teamId ? Number(teamId) : existing.team_id,
      name: name !== undefined ? String(name).trim() : existing.name,
      jerseyNumber: jerseyNumber !== undefined ? Number(jerseyNumber) : existing.jersey_number,
      role: role ?? existing.role,
      photoUrl,
      badgeColor,
    });
    res.json({ player });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const removed = await Player.remove(req.params.id);
    if (!removed) {
      return res.status(404).json({ message: 'Player not found.' });
    }
    res.json({ message: 'Player deleted.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
