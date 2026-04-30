const express = require('express');
const { body, validationResult } = require('express-validator');
const { Task, Project, TeamMember, User } = require('../models');
const { authenticate } = require('../middleware/auth');
const { Op } = require('sequelize');

const router = express.Router();
router.use(authenticate);

// Helper: check project membership
async function checkMembership(projectId, userId) {
  return TeamMember.findOne({ where: { projectId, userId } });
}

// GET /api/tasks/project/:projectId
router.get('/project/:projectId', async (req, res) => {
  try {
    const membership = await checkMembership(req.params.projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member.' });

    const tasks = await Task.findAll({
      where: { projectId: req.params.projectId },
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'taskCreator', attributes: ['id', 'name', 'email'] }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json({ tasks });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

// POST /api/tasks
router.post('/', [
  body('title').trim().isLength({ min: 1, max: 300 }).withMessage('Title is required'),
  body('projectId').isUUID().withMessage('Valid project ID is required'),
  body('status').optional().isIn(['todo', 'in-progress', 'review', 'done']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('assignedTo').optional({ nullable: true }).isUUID(),
  body('dueDate').optional({ nullable: true }).isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const membership = await checkMembership(req.body.projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member.' });

    const { title, description, status, priority, projectId, assignedTo, dueDate } = req.body;

    // If assigning, verify assignee is a member
    if (assignedTo) {
      const assigneeMembership = await checkMembership(projectId, assignedTo);
      if (!assigneeMembership) return res.status(400).json({ error: 'Assignee is not a project member.' });
    }

    const task = await Task.create({
      title, description: description || '', status: status || 'todo',
      priority: priority || 'medium', projectId, assignedTo: assignedTo || null,
      createdBy: req.user.id, dueDate: dueDate || null
    });

    const fullTask = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'taskCreator', attributes: ['id', 'name', 'email'] }
      ]
    });

    res.status(201).json({ message: 'Task created!', task: fullTask });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const membership = await checkMembership(task.projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member.' });

    const { title, description, status, priority, assignedTo, dueDate } = req.body;
    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (status) task.status = status;
    if (priority) task.priority = priority;
    if (assignedTo !== undefined) task.assignedTo = assignedTo || null;
    if (dueDate !== undefined) task.dueDate = dueDate || null;

    await task.save();

    const fullTask = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'taskCreator', attributes: ['id', 'name', 'email'] }
      ]
    });

    res.json({ message: 'Task updated!', task: fullTask });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

// PATCH /api/tasks/:id/status
router.patch('/:id/status', [
  body('status').isIn(['todo', 'in-progress', 'review', 'done']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const membership = await checkMembership(task.projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member.' });

    task.status = req.body.status;
    await task.save();

    res.json({ message: 'Status updated!', task });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ error: 'Failed to update status.' });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const membership = await checkMembership(task.projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member.' });

    // Only admin or task creator can delete
    if (membership.role !== 'admin' && task.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Only admins or task creator can delete tasks.' });
    }

    await task.destroy();
    res.json({ message: 'Task deleted.' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

module.exports = router;
