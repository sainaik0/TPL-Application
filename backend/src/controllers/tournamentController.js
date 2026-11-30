const Tournament = require('../models/Tournament');

const FORMAT_OVERS = {
  T3: 3,
  T20: 20,
  T10: 10,
  ODI: 50,
};

async function list(_req, res, next) {
  try {
    const [tournaments, active] = await Promise.all([
      Tournament.findAll(),
      Tournament.findActive(),
    ]);
    res.json({
      tournaments,
      activeTournamentId: active?.id || null,
      activeTournament: active || null,
    });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }
    res.json({ tournament });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { name, format = 'T20', oversPerInnings, startDate, endDate, status = 'Draft' } = req.body;
    if (!name || !startDate || !endDate) {
      return res.status(400).json({ message: 'Name, start date, and end date are required.' });
    }
    const overs = Number(oversPerInnings) || FORMAT_OVERS[format] || 20;
    const tournament = await Tournament.create({
      name: String(name).trim(),
      format,
      oversPerInnings: overs,
      startDate,
      endDate,
      status,
    });
    res.status(201).json({ tournament });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const existing = await Tournament.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }
    const { name, format, oversPerInnings, startDate, endDate, status } = req.body;
    const nextFormat = format ?? existing.format;
    const nextOvers =
      oversPerInnings !== undefined
        ? Number(oversPerInnings)
        : format && FORMAT_OVERS[format]
          ? FORMAT_OVERS[format]
          : existing.overs_per_innings;

    const tournament = await Tournament.update(req.params.id, {
      name: name !== undefined ? String(name).trim() : existing.name,
      format: nextFormat,
      oversPerInnings: nextOvers,
      startDate: startDate ?? existing.start_date,
      endDate: endDate ?? existing.end_date,
      status: status ?? existing.status,
    });
    res.json({ tournament });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const removed = await Tournament.remove(req.params.id);
    if (!removed) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }
    res.json({ message: 'Tournament deleted.' });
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
