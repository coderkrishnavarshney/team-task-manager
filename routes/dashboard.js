const express = require('express');
const { Task, Project, TeamMember, User } = require('../models');
const { authenticate } = require('../middleware/auth');
const { Op } = require('sequelize');

const router = express.Router();
router.use(authenticate);

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    // Get all projects user is a member of
    const memberships = await TeamMember.findAll({
      where: { userId: req.user.id },
      attributes: ['projectId']
    });
    const projectIds = memberships.map(m => m.projectId);

    // Get all tasks across user's projects
    const allTasks = await Task.findAll({
      where: { projectId: { [Op.in]: projectIds } },
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name'] },
        { model: Project, attributes: ['id', 'name'] }
      ],
      order: [['createdAt', 'DESC']]
    });

    const myTasks = allTasks.filter(t => t.assignedTo === req.user.id);
    const today = new Date().toISOString().split('T')[0];

    const overdueTasks = allTasks.filter(t =>
      t.dueDate && t.dueDate < today && t.status !== 'done'
    );

    const stats = {
      totalProjects: projectIds.length,
      totalTasks: allTasks.length,
      myTasks: myTasks.length,
      todoTasks: allTasks.filter(t => t.status === 'todo').length,
      inProgressTasks: allTasks.filter(t => t.status === 'in-progress').length,
      reviewTasks: allTasks.filter(t => t.status === 'review').length,
      doneTasks: allTasks.filter(t => t.status === 'done').length,
      overdueTasks: overdueTasks.length,
      recentTasks: allTasks.slice(0, 10).map(t => t.toJSON()),
      overdueList: overdueTasks.slice(0, 10).map(t => t.toJSON())
    };

    res.json({ stats });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data.' });
  }
});

module.exports = router;
