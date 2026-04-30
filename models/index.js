const sequelize = require('../config/database');
const User = require('./User');
const Project = require('./Project');
const Task = require('./Task');
const TeamMember = require('./TeamMember');

// User <-> Project (creator)
Project.belongsTo(User, { as: 'creator', foreignKey: 'createdBy' });
User.hasMany(Project, { foreignKey: 'createdBy', as: 'ownedProjects' });

// TeamMember associations
TeamMember.belongsTo(Project, { foreignKey: 'projectId', onDelete: 'CASCADE' });
TeamMember.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
Project.hasMany(TeamMember, { foreignKey: 'projectId', as: 'members' });
User.hasMany(TeamMember, { foreignKey: 'userId', as: 'memberships' });

// Task associations
Task.belongsTo(Project, { foreignKey: 'projectId', onDelete: 'CASCADE' });
Task.belongsTo(User, { as: 'assignee', foreignKey: 'assignedTo' });
Task.belongsTo(User, { as: 'taskCreator', foreignKey: 'createdBy' });
Project.hasMany(Task, { foreignKey: 'projectId', as: 'tasks' });
User.hasMany(Task, { as: 'assignedTasks', foreignKey: 'assignedTo' });
User.hasMany(Task, { as: 'createdTasks', foreignKey: 'createdBy' });

module.exports = { sequelize, User, Project, Task, TeamMember };
