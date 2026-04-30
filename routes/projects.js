const express = require('express');
const { body, validationResult } = require('express-validator');
const { Project, TeamMember, User, Task } = require('../models');
const { authenticate } = require('../middleware/auth');
const { Op } = require('sequelize');

const router = express.Router();
router.use(authenticate);

// GET /api/projects
router.get('/', async (req, res) => {
  try {
    const memberships = await TeamMember.findAll({
      where: { userId: req.user.id },
      attributes: ['projectId', 'role']
    });

    const projectIds = memberships.map(m => m.projectId);

    const projects = await Project.findAll({
      where: { id: { [Op.in]: projectIds } },
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        { model: TeamMember, as: 'members', attributes: ['id', 'userId', 'role'] }
      ],
      order: [['createdAt', 'DESC']]
    });

    // Attach user's role to each project
    const projectsWithRole = projects.map(p => {
      const pJson = p.toJSON();
      const mem = memberships.find(m => m.projectId === pJson.id);
      pJson.myRole = mem ? mem.role : null;
      return pJson;
    });

    res.json({ projects: projectsWithRole });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Failed to fetch projects.' });
  }
});

// GET /api/projects/:id
router.get('/:id', async (req, res) => {
  try {
    const membership = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.user.id }
    });
    if (!membership) return res.status(403).json({ error: 'Not a project member.' });

    const project = await Project.findByPk(req.params.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        {
          model: TeamMember, as: 'members',
          include: [{ model: User, attributes: ['id', 'name', 'email'] }]
        },
        {
          model: Task, as: 'tasks',
          include: [
            { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
            { model: User, as: 'taskCreator', attributes: ['id', 'name', 'email'] }
          ],
          order: [['createdAt', 'DESC']]
        }
      ]
    });

    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const pJson = project.toJSON();
    pJson.myRole = membership.role;

    res.json({ project: pJson });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Failed to fetch project.' });
  }
});

// POST /api/projects
router.post('/', [
  body('name').trim().isLength({ min: 2, max: 200 }).withMessage('Project name must be 2-200 characters'),
  body('description').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, description } = req.body;

    const project = await Project.create({
      name,
      description: description || '',
      createdBy: req.user.id
    });

    // Auto-add creator as admin
    await TeamMember.create({
      projectId: project.id,
      userId: req.user.id,
      role: 'admin'
    });

    const fullProject = await Project.findByPk(project.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        {
          model: TeamMember, as: 'members',
          include: [{ model: User, attributes: ['id', 'name', 'email'] }]
        }
      ]
    });

    const pJson = fullProject.toJSON();
    pJson.myRole = 'admin';

    res.status(201).json({ message: 'Project created!', project: pJson });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Failed to create project.' });
  }
});

// PUT /api/projects/:id
router.put('/:id', async (req, res) => {
  try {
    const membership = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.user.id }
    });
    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can update projects.' });
    }

    const project = await Project.findByPk(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const { name, description, status } = req.body;
    if (name) project.name = name;
    if (description !== undefined) project.description = description;
    if (status) project.status = status;

    await project.save();
    res.json({ message: 'Project updated!', project });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to update project.' });
  }
});

// DELETE /api/projects/:id
router.delete('/:id', async (req, res) => {
  try {
    const membership = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.user.id }
    });
    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can delete projects.' });
    }

    const project = await Project.findByPk(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    await project.destroy();
    res.json({ message: 'Project deleted.' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project.' });
  }
});

// POST /api/projects/:id/members
router.post('/:id/members', [
  body('email').isEmail().withMessage('Valid email is required'),
  body('role').optional().isIn(['admin', 'member'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const membership = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.user.id }
    });
    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can add members.' });
    }

    const user = await User.findOne({ where: { email: req.body.email } });
    if (!user) return res.status(404).json({ error: 'User not found. They must register first.' });

    const existing = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: user.id }
    });
    if (existing) return res.status(409).json({ error: 'User is already a member of this project.' });

    const newMember = await TeamMember.create({
      projectId: req.params.id,
      userId: user.id,
      role: req.body.role || 'member'
    });

    res.status(201).json({
      message: 'Member added!',
      member: {
        id: newMember.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        role: newMember.role
      }
    });
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Failed to add member.' });
  }
});

// DELETE /api/projects/:id/members/:userId
router.delete('/:id/members/:userId', async (req, res) => {
  try {
    const membership = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.user.id }
    });
    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can remove members.' });
    }

    // Can't remove yourself if you're the only admin
    if (req.params.userId === req.user.id) {
      const adminCount = await TeamMember.count({
        where: { projectId: req.params.id, role: 'admin' }
      });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot remove the last admin. Transfer admin role first.' });
      }
    }

    const member = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.params.userId }
    });
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    await member.destroy();
    res.json({ message: 'Member removed.' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Failed to remove member.' });
  }
});

// PATCH /api/projects/:id/members/:userId/role
router.patch('/:id/members/:userId/role', [
  body('role').isIn(['admin', 'member']).withMessage('Role must be admin or member')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const membership = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.user.id }
    });
    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can change roles.' });
    }

    const member = await TeamMember.findOne({
      where: { projectId: req.params.id, userId: req.params.userId }
    });
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    member.role = req.body.role;
    await member.save();

    res.json({ message: 'Role updated!', member });
  } catch (error) {
    console.error('Change role error:', error);
    res.status(500).json({ error: 'Failed to change role.' });
  }
});

module.exports = router;
