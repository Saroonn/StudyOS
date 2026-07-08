/* ==========================================================================
   StudyOS — Frontend Application Logic
   Vanilla JS. Persists to localStorage by default; if a backend is running
   at API_BASE, swap `db` calls for `api` calls (see api.* stubs below).
   ========================================================================== */

(() => {
  'use strict';

  /* ---------------------------------------------------------------------
     0. CONSTANTS & STORAGE HELPERS
  --------------------------------------------------------------------- */
  const STORAGE_KEY = 'studyos_db_v1';
  const SESSION_KEY = 'studyos_session_v1';
  const API_BASE = ''; // e.g. 'http://localhost:4000/api' when backend is live

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function loadDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore corrupted state */ }
    return { users: [], assignments: [], tasks: [], notes: [], goals: [], activity: [] };
  }
  function saveDB() { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }

  let db = loadDB();
  let session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); // { userId }

  /* ---------------------------------------------------------------------
     1. SEED DEMO DATA (first run only)
  --------------------------------------------------------------------- */
  function seedIfEmpty() {
    if (db.users.length) return;
    const userId = uid();
    db.users.push({
      id: userId, name: 'Alex Rivera', username: 'alexrivera',
      email: 'alex@studyos.app', password: 'password123', streak: 6
    });

    const in3 = addDays(2), in1 = addDays(1), in5 = addDays(5), past2 = addDays(-2), in10 = addDays(10);

    db.assignments.push(
      mkAssignment(userId, 'Lab Report: Titration Curves', 'Chemistry', 'Analyze pH curve data from Tuesday\'s lab and write conclusions.', in1, 'High', 'In Progress'),
      mkAssignment(userId, 'Essay: Symbolism in Beloved', 'English Literature', 'Close-reading essay, 1500 words, MLA format.', in3, 'Medium', 'Not Started'),
      mkAssignment(userId, 'Problem Set 6', 'Linear Algebra', 'Eigenvalues and diagonalization problems 1–12.', in5, 'Medium', 'Not Started'),
      mkAssignment(userId, 'Group Presentation Slides', 'Marketing 201', 'Finish slides 8–14 on positioning strategy.', past2, 'High', 'Completed'),
      mkAssignment(userId, 'Reading Response #4', 'Philosophy', 'Two paragraphs on Kant\'s categorical imperative.', in10, 'Low', 'Not Started')
    );

    db.tasks.push(
      mkTask(userId, 'Email professor about office hours', 'Medium', false),
      mkTask(userId, 'Print lab report cover sheet', 'Low', false),
      mkTask(userId, 'Review flashcards — Chem unit 4', 'High', false),
      mkTask(userId, 'Return library books', 'Low', true),
      mkTask(userId, 'Book study room for Thursday', 'Medium', false)
    );

    db.goals.push(
      mkGoal(userId, 'Finish first draft of thesis proposal', 'Get committee feedback before spring break.', addDays(21), 40),
      mkGoal(userId, 'Read 12 books this semester', 'Mix of assigned and personal reading.', addDays(60), 65),
      mkGoal(userId, 'Raise GPA to 3.7', 'Focus effort on Chem and Linear Algebra.', addDays(90), 20)
    );

    db.notes.push(
      mkNote(userId, 'Chem 4: Acid–Base Equilibria',
        '<h1>Acid–Base Equilibria</h1><p>Key ideas from lecture on Monday.</p><ul><li>Weak acids dissociate partially — use Ka</li><li>Buffer solutions resist pH change</li><li>Henderson–Hasselbalch: pH = pKa + log([A-]/[HA])</li></ul><li class="checklist-item"><input type="checkbox"> Review buffer capacity examples</li><li class="checklist-item"><input type="checkbox" checked> Watch supplementary video on titration</li>'),
      mkNote(userId, 'Beloved — reading notes',
        '<h2>Chapter 1–5</h2><p>Focus on how memory is depicted as physically intrusive ("rememory").</p><ul><li>House as a haunted body</li><li>Non-linear time signals trauma</li></ul>'),
      mkNote(userId, 'Study room booking info',
        '<p>3rd floor library, rooms 301–306. Book up to 2 hrs at a time via the student portal.</p>')
    );

    logActivity(userId, 'Welcome to StudyOS — your workspace has been set up with sample data.');
    saveDB();
  }
  function addDays(n){ const d = new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); }
  function mkAssignment(userId,title,subject,description,dueDate,priority,status){
    return { id:uid(), userId, title, subject, description, dueDate, priority, status, createdAt:Date.now() };
  }
  function mkTask(userId,title,priority,completed){
    return { id:uid(), userId, title, priority, completed, createdAt:Date.now() };
  }
  function mkGoal(userId,title,description,targetDate,progress){
    return { id:uid(), userId, title, description, targetDate, progress, createdAt:Date.now() };
  }
  function mkNote(userId,title,html){
    return { id:uid(), userId, title, body:html, updatedAt:Date.now() };
  }
  function logActivity(userId,text){
    db.activity.unshift({ id:uid(), userId, text, at:Date.now() });
    db.activity = db.activity.slice(0,30);
  }

  /* ---------------------------------------------------------------------
     2. AUTH
  --------------------------------------------------------------------- */
  function currentUser(){
    if(!session) return null;
    return db.users.find(u => u.id === session.userId) || null;
  }
  function setSession(userId){
    session = { userId };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
  function clearSession(){
    session = null;
    localStorage.removeItem(SESSION_KEY);
  }

  function showAuthScreen(name){
    $$('.auth-screen').forEach(s => s.classList.add('hidden'));
    $(`#screen-${name}`).classList.remove('hidden');
  }

  $$('[data-goto]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      showAuthScreen(el.dataset.goto);
      $('#login-error').textContent = '';
      $('#signup-error').textContent = '';
    });
  });

  $('#form-login').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const identifier = fd.get('identifier').trim().toLowerCase();
    const password = fd.get('password');
    const user = db.users.find(u =>
      (u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier) && u.password === password
    );
    if(!user){
      $('#login-error').textContent = 'We couldn\'t find an account with that info. Check your details and try again.';
      return;
    }
    setSession(user.id);
    enterApp();
  });

  $('#form-signup').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = fd.get('name').trim();
    const username = fd.get('username').trim().toLowerCase();
    const email = fd.get('email').trim().toLowerCase();
    const password = fd.get('password');

    if(db.users.some(u => u.email.toLowerCase() === email)){
      $('#signup-error').textContent = 'An account with that email already exists.';
      return;
    }
    if(db.users.some(u => u.username.toLowerCase() === username)){
      $('#signup-error').textContent = 'That username is taken. Try another.';
      return;
    }
    const newUser = { id:uid(), name, username, email, password, streak:0 };
    db.users.push(newUser);
    logActivity(newUser.id, 'Account created — welcome to StudyOS.');
    saveDB();
    setSession(newUser.id);
    enterApp();
  });

  $('#form-forgot').addEventListener('submit', e => {
    e.preventDefault();
    $('#form-forgot').classList.add('hidden');
    $('#forgot-success').classList.remove('hidden');
  });

  $('#btn-logout').addEventListener('click', () => {
    clearSession();
    location.reload();
  });

  /* ---------------------------------------------------------------------
     3. APP ENTRY / NAVIGATION
  --------------------------------------------------------------------- */
  function enterApp(){
    $('#auth-root').classList.add('hidden');
    $('#app-root').classList.remove('hidden');
    hydrateUserChrome();
    renderAll();
    goToPage('dashboard');
  }

  function hydrateUserChrome(){
    const u = currentUser();
    if(!u) return;
    $('#topbar-name').textContent = u.name.split(' ')[0];
    $('#topbar-avatar').textContent = u.name.charAt(0).toUpperCase();
    $('#settings-name').value = u.name;
    $('#settings-username').value = u.username;
    $('#settings-email').value = u.email;
  }

  const PAGES = ['dashboard','assignments','tasks','notes','goals','calendar','settings'];
  function goToPage(page){
    PAGES.forEach(p => $(`#page-${p}`).classList.toggle('hidden', p !== page));
    $$('.nav-item[data-page]').forEach(n => n.classList.toggle('active', n.dataset.page === page));
    closeMobileSidebar();
    if(page === 'calendar') renderCalendar();
  }
  $$('.nav-item[data-page]').forEach(btn => {
    btn.addEventListener('click', () => goToPage(btn.dataset.page));
  });

  // Sidebar collapse (desktop) & mobile drawer
  $('#sidebar-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('collapsed'));
  $('#mobile-menu-btn').addEventListener('click', () => $('#sidebar').classList.add('mobile-open'));
  function closeMobileSidebar(){ $('#sidebar').classList.remove('mobile-open'); }
  document.addEventListener('click', e => {
    const sidebar = $('#sidebar');
    if(sidebar.classList.contains('mobile-open') && !sidebar.contains(e.target) && !$('#mobile-menu-btn').contains(e.target)){
      closeMobileSidebar();
    }
  });

  // Notifications dropdown
  $('#btn-notifications').addEventListener('click', e => {
    e.stopPropagation();
    $('#notif-panel').classList.toggle('hidden');
  });
  document.addEventListener('click', e => {
    if(!$('#notif-panel').contains(e.target) && e.target.id !== 'btn-notifications'){
      $('#notif-panel').classList.add('hidden');
    }
  });

  /* ---------------------------------------------------------------------
     4. TOASTS
  --------------------------------------------------------------------- */
  function toast(msg, danger=false){
    const el = document.createElement('div');
    el.className = 'toast' + (danger ? ' toast-danger' : '');
    el.innerHTML = `<span class="toast-dot"></span><span>${escapeHTML(msg)}</span>`;
    $('#toast-container').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition='opacity .25s'; setTimeout(()=>el.remove(),250); }, 2800);
  }
  function escapeHTML(str){
    const d = document.createElement('div'); d.textContent = str; return d.innerHTML;
  }

  /* ---------------------------------------------------------------------
     5. RENDER: MASTER
  --------------------------------------------------------------------- */
  function myAssignments(){ const u = currentUser(); return db.assignments.filter(a => a.userId === u.id); }
  function myTasks(){ const u = currentUser(); return db.tasks.filter(t => t.userId === u.id); }
  function myGoals(){ const u = currentUser(); return db.goals.filter(g => g.userId === u.id); }
  function myNotes(){ const u = currentUser(); return db.notes.filter(n => n.userId === u.id); }
  function myActivity(){ const u = currentUser(); return db.activity.filter(a => a.userId === u.id); }

  function renderAll(){
    renderDashboard();
    renderAssignments();
    renderTasks();
    renderGoals();
    renderNotesList();
    renderNotifications();
  }

  /* ---------------------------------------------------------------------
     6. DASHBOARD
  --------------------------------------------------------------------- */
  function renderDashboard(){
    const u = currentUser(); if(!u) return;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    $('#dash-greeting').textContent = `${greeting}, ${u.name.split(' ')[0]}`;
    $('#dash-date').textContent = new Date().toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });

    const assignments = myAssignments();
    const tasks = myTasks();
    const goals = myGoals();

    const dueSoon = assignments.filter(a => a.status !== 'Completed');
    const pendingTasks = tasks.filter(t => !t.completed);
    const completedGoals = goals.filter(g => g.progress >= 100);

    $('#stat-assignments').textContent = dueSoon.length;
    $('#stat-tasks').textContent = pendingTasks.length;
    $('#stat-goals').textContent = completedGoals.length;

    // Productivity score: blend of completed assignments/tasks ratio
    const totalItems = assignments.length + tasks.length;
    const doneItems = assignments.filter(a=>a.status==='Completed').length + tasks.filter(t=>t.completed).length;
    const productivity = totalItems ? Math.round((doneItems/totalItems)*100) : 0;
    $('#stat-productivity').textContent = productivity + '%';
    $('#stat-streak').textContent = u.streak || 0;

    // Upcoming deadlines (assignments sorted by due date, not completed)
    const upcoming = dueSoon.slice().sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate)).slice(0,5);
    renderList('#upcoming-deadlines', upcoming, a => ({
      title:a.title, sub:a.subject, meta:formatDate(a.dueDate)
    }), 'Nothing due — enjoy the calm.');

    // Today's tasks
    const todays = pendingTasks.slice(0,6);
    renderList('#today-tasks', todays, t => ({
      title:t.title, sub:t.priority+' priority', meta: t.completed ? 'Done' : ''
    }), 'No tasks yet. Add one on the Tasks page.');

    // Recent notes
    const recentNotes = myNotes().slice().sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,5);
    renderList('#recent-notes', recentNotes, n => ({
      title:n.title || 'Untitled note', sub:stripHTML(n.body).slice(0,40), meta: timeAgo(n.updatedAt)
    }), 'No notes yet.');

    // Recent activity
    const acts = myActivity().slice(0,6);
    renderList('#recent-activity', acts, a => ({
      title:a.text, sub:'', meta: timeAgo(a.at)
    }), 'No recent activity.');
  }

  function renderList(selector, items, mapFn, emptyMsg){
    const el = $(selector);
    if(!items.length){ el.innerHTML = `<div class="list-empty">${escapeHTML(emptyMsg)}</div>`; return; }
    el.innerHTML = items.map(item => {
      const {title,sub,meta} = mapFn(item);
      return `<div class="list-item">
        <span class="list-item-dot"></span>
        <div class="list-item-body">
          <div class="list-item-title">${escapeHTML(title)}</div>
          ${sub ? `<div class="list-item-sub">${escapeHTML(sub)}</div>` : ''}
        </div>
        ${meta ? `<div class="list-item-meta">${escapeHTML(meta)}</div>` : ''}
      </div>`;
    }).join('');
  }

  function formatDate(iso){
    const d = new Date(iso+'T00:00:00');
    const diffDays = Math.round((d - new Date(todayISO()+'T00:00:00')) / 86400000);
    if(diffDays === 0) return 'Today';
    if(diffDays === 1) return 'Tomorrow';
    if(diffDays < 0) return 'Overdue';
    return d.toLocaleDateString(undefined,{month:'short',day:'numeric'});
  }
  function timeAgo(ts){
    const s = Math.round((Date.now()-ts)/1000);
    if(s<60) return 'just now';
    if(s<3600) return Math.floor(s/60)+'m ago';
    if(s<86400) return Math.floor(s/3600)+'h ago';
    return Math.floor(s/86400)+'d ago';
  }
  function stripHTML(html){ const d=document.createElement('div'); d.innerHTML=html; return d.textContent||''; }

  /* ---------------------------------------------------------------------
     7. ASSIGNMENTS
  --------------------------------------------------------------------- */
  let assignmentFilter = 'all';
  $('#assignment-status-filter').addEventListener('click', e => {
    const btn = e.target.closest('.chip'); if(!btn) return;
    $$('#assignment-status-filter .chip').forEach(c=>c.classList.remove('active'));
    btn.classList.add('active');
    assignmentFilter = btn.dataset.value;
    renderAssignments();
  });

  function renderAssignments(){
    let list = myAssignments().slice().sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate));
    if(assignmentFilter !== 'all') list = list.filter(a=>a.status===assignmentFilter);

    $('#assignments-empty').classList.toggle('hidden', list.length>0);
    $('#assignments-list').innerHTML = list.map(a => `
      <div class="item-card" data-id="${a.id}" data-type="assignment">
        <div class="item-card-top">
          <div>
            <div class="item-card-subject">${escapeHTML(a.subject)}</div>
            <h4 class="item-card-title">${escapeHTML(a.title)}</h4>
          </div>
          <span class="badge badge-priority-${a.priority.toLowerCase()}">${a.priority}</span>
        </div>
        ${a.description ? `<p class="item-card-desc">${escapeHTML(a.description)}</p>` : ''}
        <div class="item-card-footer">
          <span class="item-card-due">Due ${formatDate(a.dueDate)}</span>
          <span class="badge badge-status-${a.status.toLowerCase().replace(' ','-')}">${a.status}</span>
        </div>
      </div>
    `).join('');

    $$('#assignments-list .item-card').forEach(card => {
      card.addEventListener('click', () => openAssignmentModal(card.dataset.id));
    });
  }

  $('#btn-add-assignment').addEventListener('click', () => openAssignmentModal(null));

  function openAssignmentModal(id){
    const form = $('#form-assignment');
    form.reset();
    const deleteBtn = $('#btn-delete-assignment');
    if(id){
      const a = db.assignments.find(x=>x.id===id);
      $('#assignment-modal-title').textContent = 'Edit assignment';
      form.id.value = a.id;
      form.title.value = a.title;
      form.subject.value = a.subject;
      form.description.value = a.description||'';
      form.dueDate.value = a.dueDate;
      form.priority.value = a.priority;
      form.status.value = a.status;
      deleteBtn.style.display = 'inline-flex';
    } else {
      $('#assignment-modal-title').textContent = 'New assignment';
      form.id.value = '';
      form.dueDate.value = todayISO();
      deleteBtn.style.display = 'none';
    }
    openModal('modal-assignment');
  }

  $('#form-assignment').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get('id');
    const u = currentUser();
    const data = {
      title: fd.get('title').trim(),
      subject: fd.get('subject').trim(),
      description: fd.get('description').trim(),
      dueDate: fd.get('dueDate'),
      priority: fd.get('priority'),
      status: fd.get('status'),
    };
    if(id){
      const a = db.assignments.find(x=>x.id===id);
      Object.assign(a, data);
      logActivity(u.id, `Updated assignment "${data.title}".`);
      toast('Assignment updated');
    } else {
      db.assignments.push({ id:uid(), userId:u.id, createdAt:Date.now(), ...data });
      logActivity(u.id, `Created assignment "${data.title}".`);
      toast('Assignment created');
    }
    saveDB();
    closeModal();
    renderAssignments();
    renderDashboard();
  });

  $('#btn-delete-assignment').addEventListener('click', () => {
    const id = $('#form-assignment').id.value;
    db.assignments = db.assignments.filter(a=>a.id!==id);
    saveDB();
    closeModal();
    renderAssignments();
    renderDashboard();
    toast('Assignment deleted', true);
  });

  /* ---------------------------------------------------------------------
     8. TASKS
  --------------------------------------------------------------------- */
  let taskFilter='all', taskQuery='', taskSort='created';

  $('#btn-add-task').addEventListener('click', addTaskFromInput);
  $('#new-task-input').addEventListener('keydown', e => { if(e.key==='Enter') addTaskFromInput(); });
  function addTaskFromInput(){
    const input = $('#new-task-input');
    const title = input.value.trim();
    if(!title) return;
    const u = currentUser();
    const priority = $('#new-task-priority').value;
    db.tasks.push(mkTask(u.id, title, priority, false));
    logActivity(u.id, `Added task "${title}".`);
    saveDB();
    input.value = '';
    renderTasks();
    renderDashboard();
    toast('Task added');
  }

  $('#task-filter').addEventListener('click', e => {
    const btn = e.target.closest('.chip'); if(!btn) return;
    $$('#task-filter .chip').forEach(c=>c.classList.remove('active'));
    btn.classList.add('active');
    taskFilter = btn.dataset.value;
    renderTasks();
  });
  $('#task-search').addEventListener('input', e => { taskQuery = e.target.value.toLowerCase(); renderTasks(); });
  $('#task-sort').addEventListener('change', e => { taskSort = e.target.value; renderTasks(); });

  function renderTasks(){
    let list = myTasks().slice();
    if(taskFilter==='active') list = list.filter(t=>!t.completed);
    if(taskFilter==='completed') list = list.filter(t=>t.completed);
    if(taskQuery) list = list.filter(t=>t.title.toLowerCase().includes(taskQuery));

    const priorityRank = { High:0, Medium:1, Low:2 };
    if(taskSort==='priority') list.sort((a,b)=>priorityRank[a.priority]-priorityRank[b.priority]);
    else if(taskSort==='alpha') list.sort((a,b)=>a.title.localeCompare(b.title));
    else list.sort((a,b)=>b.createdAt-a.createdAt);

    $('#tasks-empty').classList.toggle('hidden', list.length>0);
    $('#tasks-list').innerHTML = list.map(t => `
      <div class="task-item ${t.completed?'done':''}" data-id="${t.id}">
        <button class="task-check ${t.completed?'checked':''}" data-action="toggle">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6L5 8.5L9.5 3.5" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <span class="task-title">${escapeHTML(t.title)}</span>
        <span class="badge badge-priority-${t.priority.toLowerCase()}">${t.priority}</span>
        <button class="task-delete" data-action="delete" aria-label="Delete task">
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M3.5 3.5L11.5 11.5M11.5 3.5L3.5 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </button>
      </div>
    `).join('');

    $$('#tasks-list .task-item').forEach(item => {
      const id = item.dataset.id;
      item.querySelector('[data-action="toggle"]').addEventListener('click', () => toggleTask(id));
      item.querySelector('[data-action="delete"]').addEventListener('click', () => deleteTask(id));
    });
  }
  function toggleTask(id){
    const t = db.tasks.find(x=>x.id===id);
    t.completed = !t.completed;
    saveDB(); renderTasks(); renderDashboard();
  }
  function deleteTask(id){
    db.tasks = db.tasks.filter(t=>t.id!==id);
    saveDB(); renderTasks(); renderDashboard();
    toast('Task deleted', true);
  }

  /* ---------------------------------------------------------------------
     9. GOALS
  --------------------------------------------------------------------- */
  function renderGoals(){
    const list = myGoals().slice().sort((a,b)=>new Date(a.targetDate)-new Date(b.targetDate));
    $('#goals-empty').classList.toggle('hidden', list.length>0);
    $('#goals-list').innerHTML = list.map(g => `
      <div class="item-card" data-id="${g.id}">
        <div class="item-card-top">
          <div>
            <h4 class="item-card-title">${escapeHTML(g.title)}</h4>
          </div>
          <span class="badge badge-status-${g.progress>=100?'completed':g.progress>0?'in-progress':'not-started'}">${g.progress}%</span>
        </div>
        ${g.description ? `<p class="item-card-desc">${escapeHTML(g.description)}</p>` : ''}
        <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,g.progress)}%"></div></div>
        <div class="progress-label"><span>Target: ${formatDate(g.targetDate)}</span><span>${g.progress}% complete</span></div>
      </div>
    `).join('');

    $$('#goals-list .item-card').forEach(card => {
      card.addEventListener('click', () => openGoalModal(card.dataset.id));
    });
  }

  $('#btn-add-goal').addEventListener('click', () => openGoalModal(null));

  function openGoalModal(id){
    const form = $('#form-goal');
    form.reset();
    const deleteBtn = $('#btn-delete-goal');
    if(id){
      const g = db.goals.find(x=>x.id===id);
      $('#goal-modal-title').textContent = 'Edit goal';
      form.id.value = g.id;
      form.title.value = g.title;
      form.description.value = g.description||'';
      form.targetDate.value = g.targetDate;
      form.progress.value = g.progress;
      deleteBtn.style.display = 'inline-flex';
    } else {
      $('#goal-modal-title').textContent = 'New goal';
      form.id.value = '';
      form.targetDate.value = addDays(30);
      form.progress.value = 0;
      deleteBtn.style.display = 'none';
    }
    openModal('modal-goal');
  }

  $('#form-goal').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get('id');
    const u = currentUser();
    const data = {
      title: fd.get('title').trim(),
      description: fd.get('description').trim(),
      targetDate: fd.get('targetDate'),
      progress: Math.max(0, Math.min(100, parseInt(fd.get('progress'),10)||0)),
    };
    if(id){
      Object.assign(db.goals.find(x=>x.id===id), data);
      logActivity(u.id, `Updated goal "${data.title}".`);
      toast('Goal updated');
    } else {
      db.goals.push({ id:uid(), userId:u.id, createdAt:Date.now(), ...data });
      logActivity(u.id, `Set new goal "${data.title}".`);
      toast('Goal created');
    }
    saveDB();
    closeModal();
    renderGoals();
    renderDashboard();
  });

  $('#btn-delete-goal').addEventListener('click', () => {
    const id = $('#form-goal').id.value;
    db.goals = db.goals.filter(g=>g.id!==id);
    saveDB();
    closeModal();
    renderGoals();
    renderDashboard();
    toast('Goal deleted', true);
  });

  /* ---------------------------------------------------------------------
     10. NOTES
  --------------------------------------------------------------------- */
  let activeNoteId = null;
  let notesQuery = '';

  $('#notes-search').addEventListener('input', e => { notesQuery = e.target.value.toLowerCase(); renderNotesList(); });

  function renderNotesList(){
    let list = myNotes().slice().sort((a,b)=>b.updatedAt-a.updatedAt);
    if(notesQuery) list = list.filter(n => (n.title+stripHTML(n.body)).toLowerCase().includes(notesQuery));

    if(!activeNoteId && list.length) activeNoteId = list[0].id;

    $('#notes-list').innerHTML = list.map(n => `
      <div class="note-list-item ${n.id===activeNoteId?'active':''}" data-id="${n.id}">
        <div class="note-list-item-title">${escapeHTML(n.title || 'Untitled note')}</div>
        <div class="note-list-item-preview">${escapeHTML(stripHTML(n.body).slice(0,60) || 'No content yet')}</div>
      </div>
    `).join('') || '<div class="list-empty">No notes found</div>';

    $$('.note-list-item').forEach(el => {
      el.addEventListener('click', () => { activeNoteId = el.dataset.id; renderNotesList(); loadNoteIntoEditor(); });
    });

    loadNoteIntoEditor();
  }

  function loadNoteIntoEditor(){
    const note = myNotes().find(n=>n.id===activeNoteId);
    if(!note){
      $('#note-title-input').value = '';
      $('#note-body').innerHTML = '';
      $('#note-meta').textContent = '';
      return;
    }
    $('#note-title-input').value = note.title;
    $('#note-body').innerHTML = note.body;
    $('#note-meta').textContent = 'Edited ' + timeAgo(note.updatedAt);
  }

  $('#btn-new-note').addEventListener('click', () => {
    const u = currentUser();
    const note = mkNote(u.id, '', '');
    db.notes.push(note);
    activeNoteId = note.id;
    saveDB();
    renderNotesList();
    $('#note-title-input').focus();
  });

  $('#btn-delete-note').addEventListener('click', () => {
    if(!activeNoteId) return;
    db.notes = db.notes.filter(n=>n.id!==activeNoteId);
    activeNoteId = null;
    saveDB();
    renderNotesList();
    renderDashboard();
    toast('Note deleted', true);
  });

  let saveTimer = null;
  function scheduleNoteSave(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistActiveNote, 400);
  }
  function persistActiveNote(){
    const note = db.notes.find(n=>n.id===activeNoteId);
    if(!note) return;
    note.title = $('#note-title-input').value;
    note.body = $('#note-body').innerHTML;
    note.updatedAt = Date.now();
    saveDB();
    $('#note-meta').textContent = 'Edited just now';
    renderNotesList();
    renderDashboard();
  }
  $('#note-title-input').addEventListener('input', scheduleNoteSave);
  $('#note-body').addEventListener('input', scheduleNoteSave);

  // Formatting toolbar
  $('#editor-toolbar').addEventListener('click', e => {
    const btn = e.target.closest('button[data-cmd]');
    if(!btn) return;
    $('#note-body').focus();
    const cmd = btn.dataset.cmd;
    if(cmd === 'checklist'){
      document.execCommand('insertHTML', false, '<li class="checklist-item"><input type="checkbox"> New item</li>');
    } else if(cmd === 'formatBlock'){
      document.execCommand('formatBlock', false, btn.dataset.value);
    } else {
      document.execCommand(cmd, false, null);
    }
    scheduleNoteSave();
  });

  /* ---------------------------------------------------------------------
     11. CALENDAR
  --------------------------------------------------------------------- */
  let calCursor = new Date();
  $('#cal-prev').addEventListener('click', () => { calCursor.setMonth(calCursor.getMonth()-1); renderCalendar(); });
  $('#cal-next').addEventListener('click', () => { calCursor.setMonth(calCursor.getMonth()+1); renderCalendar(); });

  function renderCalendar(){
    const year = calCursor.getFullYear(), month = calCursor.getMonth();
    $('#cal-label').textContent = calCursor.toLocaleDateString(undefined,{month:'long',year:'numeric'});

    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month+1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const events = {}; // 'YYYY-MM-DD' -> [{type,label}]
    function pushEvent(dateStr, type, label){
      if(!events[dateStr]) events[dateStr] = [];
      events[dateStr].push({type,label});
    }
    myAssignments().forEach(a => pushEvent(a.dueDate,'assignment',a.title));
    myGoals().forEach(g => pushEvent(g.targetDate,'goal',g.title));

    const cells = [];
    for(let i=startOffset-1;i>=0;i--){
      cells.push({ day: daysInPrevMonth-i, other:true, dateStr:null });
    }
    for(let d=1; d<=daysInMonth; d++){
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      cells.push({ day:d, other:false, dateStr });
    }
    while(cells.length % 7 !== 0){
      cells.push({ day: cells.length - (startOffset+daysInMonth) + 1, other:true, dateStr:null });
    }

    const todayStr = todayISO();
    $('#calendar-grid').innerHTML = cells.map(c => {
      const evs = c.dateStr ? (events[c.dateStr]||[]) : [];
      const shown = evs.slice(0,2);
      const more = evs.length - shown.length;
      const isToday = c.dateStr === todayStr;
      return `<div class="cal-cell ${c.other?'other-month':''} ${isToday?'today':''}">
        <span class="cal-daynum">${c.day}</span>
        ${shown.map(ev => `<span class="cal-event cal-event-${ev.type}">${escapeHTML(ev.label)}</span>`).join('')}
        ${more>0 ? `<span class="cal-more">+${more} more</span>` : ''}
      </div>`;
    }).join('');
  }

  /* ---------------------------------------------------------------------
     12. NOTIFICATIONS
  --------------------------------------------------------------------- */
  function renderNotifications(){
    const assignments = myAssignments().filter(a=>a.status!=='Completed');
    const dueSoon = assignments.filter(a => {
      const days = Math.round((new Date(a.dueDate) - new Date(todayISO()))/86400000);
      return days <= 2;
    });
    $('#notif-dot').classList.toggle('hidden', dueSoon.length===0);
    $('#notif-list').innerHTML = dueSoon.length
      ? dueSoon.map(a => `<div class="notif-item"><strong>${escapeHTML(a.title)}</strong><span>Due ${formatDate(a.dueDate)} · ${escapeHTML(a.subject)}</span></div>`).join('')
      : '<div class="notif-empty">You\'re all caught up.</div>';
  }

  /* ---------------------------------------------------------------------
     13. SETTINGS
  --------------------------------------------------------------------- */
  $('#form-settings-profile').addEventListener('submit', e => {
    e.preventDefault();
    const u = currentUser();
    u.name = $('#settings-name').value.trim() || u.name;
    u.username = $('#settings-username').value.trim() || u.username;
    u.email = $('#settings-email').value.trim() || u.email;
    saveDB();
    hydrateUserChrome();
    flashSaved('#save-confirm-profile');
    toast('Profile updated');
  });

  $('#form-settings-password').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const u = currentUser();
    if(fd.get('current') !== u.password){
      toast('Current password is incorrect', true);
      return;
    }
    if(!fd.get('new') || fd.get('new').length < 8){
      toast('New password must be at least 8 characters', true);
      return;
    }
    u.password = fd.get('new');
    saveDB();
    e.target.reset();
    flashSaved('#save-confirm-password');
    toast('Password updated');
  });

  function flashSaved(sel){
    const el = $(sel);
    el.classList.add('show');
    setTimeout(()=>el.classList.remove('show'), 2000);
  }

  $$('.theme-option').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.theme-option').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      toast(btn.dataset.theme === 'dim' ? 'Dim theme applied' : 'Dark theme applied');
    });
  });

  $('#btn-delete-account').addEventListener('click', () => {
    if(!confirm('This will permanently delete your account and all your data. Continue?')) return;
    const u = currentUser();
    db.users = db.users.filter(x=>x.id!==u.id);
    db.assignments = db.assignments.filter(x=>x.userId!==u.id);
    db.tasks = db.tasks.filter(x=>x.userId!==u.id);
    db.notes = db.notes.filter(x=>x.userId!==u.id);
    db.goals = db.goals.filter(x=>x.userId!==u.id);
    saveDB();
    clearSession();
    location.reload();
  });

  /* ---------------------------------------------------------------------
     14. GLOBAL SEARCH (topbar)
  --------------------------------------------------------------------- */
  $('#global-search').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    if(!q) return;
    // Lightweight behavior: jump user to the most relevant section
    if(myNotes().some(n => (n.title+stripHTML(n.body)).toLowerCase().includes(q))){
      // no-op: keep as a soft hint, avoid being too aggressive with auto-nav
    }
  });

  /* ---------------------------------------------------------------------
     15. MODAL HELPERS
  --------------------------------------------------------------------- */
  function openModal(id){
    $('#modal-overlay').classList.remove('hidden');
    $$('.modal').forEach(m => m.classList.toggle('hidden', m.id !== id));
  }
  function closeModal(){ $('#modal-overlay').classList.add('hidden'); }
  $('#modal-overlay').addEventListener('click', e => {
    if(e.target.id === 'modal-overlay') closeModal();
  });
  $$('[data-close]').forEach(el => el.addEventListener('click', closeModal));
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeModal(); });

  /* ---------------------------------------------------------------------
     16. OPTIONAL BACKEND API STUBS (used if a real server is deployed)
     Swap the `db`-based functions above for these once server.js is running.
  --------------------------------------------------------------------- */
  const api = {
    async request(path, opts={}){
      const res = await fetch(`${API_BASE}${path}`, {
        headers: { 'Content-Type':'application/json' },
        credentials:'include',
        ...opts
      });
      if(!res.ok) throw new Error((await res.json().catch(()=>({}))).message || 'Request failed');
      return res.json();
    },
    login: (identifier,password) => api.request('/auth/login', { method:'POST', body:JSON.stringify({identifier,password}) }),
    signup: (payload) => api.request('/auth/signup', { method:'POST', body:JSON.stringify(payload) }),
    logout: () => api.request('/auth/logout', { method:'POST' }),
  };

  /* ---------------------------------------------------------------------
     17. BOOTSTRAP
  --------------------------------------------------------------------- */
  seedIfEmpty();
  if(session && currentUser()){
    enterApp();
  } else {
    $('#auth-root').classList.remove('hidden');
    $('#app-root').classList.add('hidden');
  }

})();
