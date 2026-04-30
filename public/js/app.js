/* TaskFlow — Main Application */
const API = '/api';
let token = localStorage.getItem('token');
let currentUser = null;
let currentPage = 'dashboard';
let currentProject = null;

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(API + path, { ...opts, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.errors?.[0]?.msg || 'Request failed');
  return data;
}

function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function openModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }
document.getElementById('modal-overlay').addEventListener('click', e => { if (e.target.id === 'modal-overlay') closeModal(); });

function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }

function showAuth(mode = 'login') {
  document.getElementById('sidebar').classList.add('hidden');
  document.getElementById('main-content').classList.remove('with-sidebar');
  const isLogin = mode === 'login';
  document.getElementById('main-content').innerHTML = `
    <div class="auth-container"><div class="auth-card">
      <div class="auth-brand"><div class="brand-icon"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg></div><span class="brand-text">TaskFlow</span></div>
      <div class="auth-header"><h1>${isLogin ? 'Welcome Back' : 'Create Account'}</h1><p>${isLogin ? 'Sign in to manage your projects' : 'Get started with TaskFlow'}</p></div>
      <form id="auth-form">
        ${!isLogin ? '<div class="form-group"><label>Full Name</label><input class="form-input" id="auth-name" placeholder="John Doe" required></div>' : ''}
        <div class="form-group"><label>Email</label><input class="form-input" id="auth-email" type="email" placeholder="you@example.com" required></div>
        <div class="form-group"><label>Password</label><input class="form-input" id="auth-password" type="password" placeholder="••••••••" minlength="6" required></div>
        <button class="btn btn-primary btn-full" type="submit" id="auth-submit">${isLogin ? 'Sign In' : 'Create Account'}</button>
      </form>
      <div class="auth-toggle">${isLogin ? 'No account? <a id="switch-auth">Sign up</a>' : 'Have an account? <a id="switch-auth">Sign in</a>'}</div>
    </div></div>`;
  document.getElementById('switch-auth').onclick = () => showAuth(isLogin ? 'register' : 'login');
  document.getElementById('auth-form').onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('auth-submit');
    btn.disabled = true; btn.textContent = 'Loading...';
    try {
      const body = { email: document.getElementById('auth-email').value, password: document.getElementById('auth-password').value };
      if (!isLogin) body.name = document.getElementById('auth-name').value;
      const data = await api(`/auth/${isLogin ? 'login' : 'register'}`, { method: 'POST', body: JSON.stringify(body) });
      token = data.token; localStorage.setItem('token', token); currentUser = data.user;
      toast(data.message, 'success'); initApp();
    } catch (err) { toast(err.message, 'error'); btn.disabled = false; btn.textContent = isLogin ? 'Sign In' : 'Create Account'; }
  };
}

function logout() { token = null; currentUser = null; localStorage.removeItem('token'); showAuth('login'); }

async function initApp() {
  if (!token) return showAuth('login');
  try { const data = await api('/auth/me'); currentUser = data.user; } catch { return logout(); }
  document.getElementById('sidebar').classList.remove('hidden');
  document.getElementById('main-content').classList.add('with-sidebar');
  document.getElementById('user-name').textContent = currentUser.name;
  document.getElementById('user-email').textContent = currentUser.email;
  document.getElementById('user-avatar').textContent = currentUser.name.charAt(0).toUpperCase();
  document.getElementById('btn-logout').onclick = logout;
  document.querySelectorAll('.nav-item').forEach(n => { n.onclick = e => { e.preventDefault(); navigateTo(n.dataset.page); }; });
  navigateTo('dashboard');
}

function navigateTo(page) {
  currentPage = page; currentProject = null;
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === page));
  if (page === 'dashboard') showDashboard(); else showProjects();
}

async function showDashboard() {
  const mc = document.getElementById('main-content');
  mc.innerHTML = '<div class="loading"><div class="spinner"></div>Loading...</div>';
  try {
    const { stats } = await api('/dashboard/stats');
    mc.innerHTML = `
      <div class="page-header"><h1>📊 <span>Dashboard</span></h1></div>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-icon purple">📁</div><div class="stat-info"><div class="stat-value">${stats.totalProjects}</div><div class="stat-label">Projects</div></div></div>
        <div class="stat-card"><div class="stat-icon blue">📋</div><div class="stat-info"><div class="stat-value">${stats.totalTasks}</div><div class="stat-label">Total Tasks</div></div></div>
        <div class="stat-card"><div class="stat-icon green">✅</div><div class="stat-info"><div class="stat-value">${stats.doneTasks}</div><div class="stat-label">Completed</div></div></div>
        <div class="stat-card"><div class="stat-icon yellow">⏳</div><div class="stat-info"><div class="stat-value">${stats.inProgressTasks}</div><div class="stat-label">In Progress</div></div></div>
        <div class="stat-card"><div class="stat-icon red">🔥</div><div class="stat-info"><div class="stat-value">${stats.overdueTasks}</div><div class="stat-label">Overdue</div></div></div>
      </div>
      <div class="section"><div class="section-header"><h2 class="section-title">Overdue Tasks</h2></div>
        ${stats.overdueList.length ? stats.overdueList.map(t => `<div class="task-card" style="margin-bottom:8px"><div class="task-title">${esc(t.title)}</div><div class="task-meta"><span class="priority-dot ${t.priority}"></span><span class="task-due overdue">Due: ${t.dueDate}</span><span class="task-assignee">${t.Project?.name||''}</span></div></div>`).join('') : '<div class="empty-state"><p>No overdue tasks 🎉</p></div>'}
      </div>
      <div class="section"><div class="section-header"><h2 class="section-title">Recent Tasks</h2></div>
        ${stats.recentTasks.length ? stats.recentTasks.map(t => `<div class="task-card" style="margin-bottom:8px"><div class="task-title">${esc(t.title)}</div><div class="task-meta"><span class="status-badge ${t.status}">${t.status}</span><span class="priority-dot ${t.priority}"></span>${t.dueDate?`<span class="task-due">${t.dueDate}</span>`:''}<span class="task-assignee">${t.Project?.name||''}</span></div></div>`).join('') : '<div class="empty-state"><p>No tasks yet</p></div>'}
      </div>`;
  } catch (err) { mc.innerHTML = `<div class="empty-state"><h3>Error</h3><p>${esc(err.message)}</p></div>`; }
}

async function showProjects() {
  const mc = document.getElementById('main-content');
  mc.innerHTML = '<div class="loading"><div class="spinner"></div>Loading...</div>';
  try {
    const { projects } = await api('/projects');
    mc.innerHTML = `
      <div class="page-header"><h1>📁 <span>Projects</span></h1><button class="btn btn-primary" id="btn-new-project">+ New Project</button></div>
      ${projects.length ? `<div class="projects-grid">${projects.map(p => `<div class="project-card" data-id="${p.id}"><div class="project-card-header"><h3>${esc(p.name)}</h3><span class="project-status ${p.status}">${p.status}</span></div><div class="project-desc">${esc(p.description||'No description')}</div><div class="project-meta"><span class="project-meta-item">👥 ${p.members?.length||0}</span><span class="role-badge ${p.myRole}">${p.myRole}</span></div></div>`).join('')}</div>` : '<div class="empty-state"><h3>No projects yet</h3><p>Create your first project</p></div>'}`;
    document.getElementById('btn-new-project').onclick = showNewProjectModal;
    document.querySelectorAll('.project-card').forEach(c => { c.onclick = () => showProjectDetail(c.dataset.id); });
  } catch (err) { mc.innerHTML = `<div class="empty-state"><h3>Error</h3><p>${esc(err.message)}</p></div>`; }
}

function showNewProjectModal() {
  openModal(`<div class="modal-header"><h2>New Project</h2><button class="modal-close" onclick="closeModal()">✕</button></div>
    <form id="pf"><div class="form-group"><label>Name</label><input class="form-input" id="pf-name" required></div>
    <div class="form-group"><label>Description</label><textarea class="form-input" id="pf-desc"></textarea></div>
    <div class="modal-footer"><button class="btn btn-secondary" type="button" onclick="closeModal()">Cancel</button><button class="btn btn-primary" type="submit">Create</button></div></form>`);
  document.getElementById('pf').onsubmit = async e => {
    e.preventDefault();
    try { await api('/projects', { method: 'POST', body: JSON.stringify({ name: document.getElementById('pf-name').value, description: document.getElementById('pf-desc').value }) }); closeModal(); toast('Project created!', 'success'); showProjects(); } catch (err) { toast(err.message, 'error'); }
  };
}

async function showProjectDetail(id) {
  const mc = document.getElementById('main-content');
  mc.innerHTML = '<div class="loading"><div class="spinner"></div>Loading...</div>';
  try {
    const { project } = await api(`/projects/${id}`);
    currentProject = project;
    const tasks = project.tasks || [];
    const cols = ['todo','in-progress','review','done'];
    const colN = {'todo':'📋 To Do','in-progress':'🔄 In Progress','review':'👁 Review','done':'✅ Done'};
    const isAdmin = project.myRole === 'admin';
    const today = new Date().toISOString().split('T')[0];
    const dp = tasks.length ? Math.round((tasks.filter(t=>t.status==='done').length/tasks.length)*100) : 0;
    mc.innerHTML = `
      <button class="back-btn" id="back-btn">← Back to Projects</button>
      <div class="page-header"><div><h1>${esc(project.name)}</h1><p style="color:var(--text-secondary);font-size:.88rem;margin-top:4px">${esc(project.description||'')}</p><div class="progress-bar" style="max-width:300px"><div class="progress-fill" style="width:${dp}%"></div></div><span style="font-size:.75rem;color:var(--text-muted)">${dp}% complete</span></div>
        <div style="display:flex;gap:8px">${isAdmin?'<button class="btn btn-secondary btn-sm" id="btn-add-member">+ Member</button>':''}<button class="btn btn-primary btn-sm" id="btn-add-task">+ Task</button></div></div>
      <div class="tabs"><button class="tab-btn active" data-tab="board">Board</button><button class="tab-btn" data-tab="members">Members (${project.members?.length||0})</button></div>
      <div id="tab-content"><div class="task-columns">${cols.map(s=>{const ct=tasks.filter(t=>t.status===s);return`<div class="task-column"><div class="task-column-header"><span class="task-column-title">${colN[s]} <span class="task-count">${ct.length}</span></span></div>${ct.length?ct.map(t=>taskHTML(t,today)).join(''):'<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:.82rem">No tasks</div>'}</div>`;}).join('')}</div></div>`;
    document.getElementById('back-btn').onclick = () => showProjects();
    document.getElementById('btn-add-task').onclick = () => showNewTaskModal(id);
    if (isAdmin && document.getElementById('btn-add-member')) document.getElementById('btn-add-member').onclick = () => showAddMemberModal(id);
    document.querySelectorAll('.tab-btn').forEach(b => { b.onclick = () => { document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active')); b.classList.add('active'); b.dataset.tab==='board' ? showProjectDetail(id) : showMembers(id); }; });
    document.querySelectorAll('.task-card[data-tid]').forEach(c => { c.onclick = () => showTaskModal(tasks.find(t=>t.id===c.dataset.tid), id); });
  } catch (err) { mc.innerHTML = `<div class="empty-state"><h3>Error</h3><p>${esc(err.message)}</p></div>`; }
}

function taskHTML(t, today) {
  const od = t.dueDate && t.dueDate < today && t.status !== 'done';
  return `<div class="task-card" data-tid="${t.id}"><div class="task-title">${esc(t.title)}</div><div class="task-meta"><span class="priority-dot ${t.priority}"></span>${t.assignee?`<span class="task-assignee">👤 ${esc(t.assignee.name)}</span>`:''}${t.dueDate?`<span class="task-due ${od?'overdue':''}">${t.dueDate}</span>`:''}</div></div>`;
}

function showTaskModal(task, pid) {
  const members = currentProject?.members || [];
  const canDel = currentProject?.myRole==='admin' || task.createdBy===currentUser.id;
  openModal(`<div class="modal-header"><h2>Edit Task</h2><button class="modal-close" onclick="closeModal()">✕</button></div>
    <form id="etf">
      <div class="form-group"><label>Title</label><input class="form-input" id="et-t" value="${esc(task.title)}" required></div>
      <div class="form-group"><label>Description</label><textarea class="form-input" id="et-d">${esc(task.description||'')}</textarea></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div class="form-group"><label>Status</label><select class="form-input" id="et-s"><option value="todo" ${task.status==='todo'?'selected':''}>To Do</option><option value="in-progress" ${task.status==='in-progress'?'selected':''}>In Progress</option><option value="review" ${task.status==='review'?'selected':''}>Review</option><option value="done" ${task.status==='done'?'selected':''}>Done</option></select></div>
        <div class="form-group"><label>Priority</label><select class="form-input" id="et-p"><option value="low" ${task.priority==='low'?'selected':''}>Low</option><option value="medium" ${task.priority==='medium'?'selected':''}>Medium</option><option value="high" ${task.priority==='high'?'selected':''}>High</option><option value="urgent" ${task.priority==='urgent'?'selected':''}>Urgent</option></select></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div class="form-group"><label>Assignee</label><select class="form-input" id="et-a"><option value="">Unassigned</option>${members.map(m=>`<option value="${m.User?.id||m.userId}" ${task.assignedTo===(m.User?.id||m.userId)?'selected':''}>${esc(m.User?.name||'Member')}</option>`).join('')}</select></div>
        <div class="form-group"><label>Due Date</label><input class="form-input" id="et-dd" type="date" value="${task.dueDate||''}"></div>
      </div>
      <div class="modal-footer">${canDel?'<button class="btn btn-danger btn-sm" type="button" id="del-t">Delete</button>':''}<button class="btn btn-secondary" type="button" onclick="closeModal()">Cancel</button><button class="btn btn-primary" type="submit">Save</button></div>
    </form>`);
  document.getElementById('etf').onsubmit = async e => {
    e.preventDefault();
    try { await api(`/tasks/${task.id}`, { method: 'PUT', body: JSON.stringify({ title: document.getElementById('et-t').value, description: document.getElementById('et-d').value, status: document.getElementById('et-s').value, priority: document.getElementById('et-p').value, assignedTo: document.getElementById('et-a').value||null, dueDate: document.getElementById('et-dd').value||null }) }); closeModal(); toast('Task updated!','success'); showProjectDetail(pid); } catch (err) { toast(err.message,'error'); }
  };
  if (canDel) document.getElementById('del-t').onclick = async () => {
    if (!confirm('Delete this task?')) return;
    try { await api(`/tasks/${task.id}`,{method:'DELETE'}); closeModal(); toast('Deleted','success'); showProjectDetail(pid); } catch(err){ toast(err.message,'error'); }
  };
}

function showNewTaskModal(pid) {
  const members = currentProject?.members || [];
  openModal(`<div class="modal-header"><h2>New Task</h2><button class="modal-close" onclick="closeModal()">✕</button></div>
    <form id="ntf">
      <div class="form-group"><label>Title</label><input class="form-input" id="nt-t" required></div>
      <div class="form-group"><label>Description</label><textarea class="form-input" id="nt-d"></textarea></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div class="form-group"><label>Priority</label><select class="form-input" id="nt-p"><option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></div>
        <div class="form-group"><label>Due Date</label><input class="form-input" id="nt-dd" type="date"></div>
      </div>
      <div class="form-group"><label>Assignee</label><select class="form-input" id="nt-a"><option value="">Unassigned</option>${members.map(m=>`<option value="${m.User?.id||m.userId}">${esc(m.User?.name||'Member')}</option>`).join('')}</select></div>
      <div class="modal-footer"><button class="btn btn-secondary" type="button" onclick="closeModal()">Cancel</button><button class="btn btn-primary" type="submit">Create</button></div>
    </form>`);
  document.getElementById('ntf').onsubmit = async e => {
    e.preventDefault();
    try { await api('/tasks', { method:'POST', body: JSON.stringify({ title: document.getElementById('nt-t').value, description: document.getElementById('nt-d').value, priority: document.getElementById('nt-p').value, projectId: pid, assignedTo: document.getElementById('nt-a').value||null, dueDate: document.getElementById('nt-dd').value||null }) }); closeModal(); toast('Task created!','success'); showProjectDetail(pid); } catch(err){ toast(err.message,'error'); }
  };
}

async function showMembers(pid) {
  const tc = document.getElementById('tab-content');
  const { project } = await api(`/projects/${pid}`);
  const isAdmin = project.myRole === 'admin';
  tc.innerHTML = `<div class="members-list">${project.members.map(m => `<div class="member-row"><div class="member-info"><div class="member-avatar">${(m.User?.name||'?').charAt(0).toUpperCase()}</div><div><div class="member-name">${esc(m.User?.name||'Unknown')}</div><div class="member-email">${esc(m.User?.email||'')}</div></div></div><div class="member-actions"><span class="role-badge ${m.role}">${m.role}</span>${isAdmin&&m.userId!==currentUser.id?`<button class="btn btn-danger btn-sm" onclick="removeMember('${pid}','${m.userId}')">Remove</button>`:''}</div></div>`).join('')}</div>`;
}

window.removeMember = async (pid, uid) => {
  if (!confirm('Remove this member?')) return;
  try { await api(`/projects/${pid}/members/${uid}`,{method:'DELETE'}); toast('Removed','success'); showProjectDetail(pid); } catch(err){ toast(err.message,'error'); }
};

function showAddMemberModal(pid) {
  openModal(`<div class="modal-header"><h2>Add Member</h2><button class="modal-close" onclick="closeModal()">✕</button></div>
    <form id="amf">
      <div class="form-group"><label>Email</label><input class="form-input" id="am-e" type="email" required placeholder="member@example.com"></div>
      <div class="form-group"><label>Role</label><select class="form-input" id="am-r"><option value="member">Member</option><option value="admin">Admin</option></select></div>
      <div class="modal-footer"><button class="btn btn-secondary" type="button" onclick="closeModal()">Cancel</button><button class="btn btn-primary" type="submit">Add</button></div>
    </form>`);
  document.getElementById('amf').onsubmit = async e => {
    e.preventDefault();
    try { await api(`/projects/${pid}/members`, { method:'POST', body: JSON.stringify({ email: document.getElementById('am-e').value, role: document.getElementById('am-r').value }) }); closeModal(); toast('Member added!','success'); showProjectDetail(pid); } catch(err){ toast(err.message,'error'); }
  };
}

initApp();
