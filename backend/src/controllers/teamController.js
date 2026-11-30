const Team = require('../models/Team');
const Tournament = require('../models/Tournament');
const Player = require('../models/Player');
const { recalculatePointsTable } = require('../services/pointsTableService');

async function list(req, res, next) {
  try {
    let tournamentId = req.query.tournamentId ? Number(req.query.tournamentId) : null;
    if (req.query.activeOnly === 'true' && !tournamentId) {
      const active = await Tournament.findActive();
      tournamentId = active?.id || null;
    }
    const teams = await Team.findAll({ tournamentId });
    res.json({ teams });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found.' });
    }
    const players = await Player.findAll({ teamId: team.id });
    res.json({ team, players });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { tournamentId, name, shortCode, captainName, badgeColor } = req.body;
    let resolvedTournamentId = tournamentId ? Number(tournamentId) : null;
    if (!resolvedTournamentId) {
      const active = await Tournament.findActive();
      resolvedTournamentId = active?.id || null;
    }
    if (!resolvedTournamentId) {
      return res.status(400).json({ message: 'Please create or select a tournament first.' });
    }
    if (!name || !captainName) {
      return res.status(400).json({ message: 'Team name and captain name are required.' });
    }

    const logoUrl = req.file ? `/uploads/${req.file.filename}` : null;
    const team = await Team.create({
      tournamentId: resolvedTournamentId,
      name: String(name).trim(),
      shortCode,
      captainName: String(captainName).trim(),
      logoUrl,
      badgeColor,
    });

    await recalculatePointsTable(resolvedTournamentId);
    res.status(201).json({ team });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'A team with this name already exists in the tournament.' });
    }
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const existing = await Team.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Team not found.' });
    }
    const { tournamentId, name, shortCode, captainName, badgeColor } = req.body;
    const logoUrl = req.file ? `/uploads/${req.file.filename}` : undefined;

    const team = await Team.update(req.params.id, {
      tournamentId: tournamentId ? Number(tournamentId) : existing.tournament_id,
      name: name !== undefined ? String(name).trim() : existing.name,
      shortCode,
      captainName: captainName !== undefined ? String(captainName).trim() : existing.captain_name,
      logoUrl,
      badgeColor,
    });

    await recalculatePointsTable(team.tournament_id);
    res.json({ team });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'A team with this name already exists in the tournament.' });
    }
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const existing = await Team.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Team not found.' });
    }
    await Team.remove(req.params.id);
    await recalculatePointsTable(existing.tournament_id);
    res.json({ message: 'Team deleted.' });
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
