'use strict'
// Old versions ran sync({ alter: true }); if one crashed half way through rebuilding a table,
// a `<Table>_backup` copy with old data stayed behind and got in the way of the real one.
exports.up = async ({ sequelize, transaction }) => {
  const [tables] = await sequelize.query(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%\\_backup' ESCAPE '\\'", { transaction }
  )
  for (const { name } of tables) await sequelize.query(`DROP TABLE IF EXISTS \`${name}\``, { transaction })
}
