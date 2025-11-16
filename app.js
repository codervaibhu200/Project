// app.js - InnoVillage (static, localStorage-powered)
// Demo admin credentials:
// username: gramsevak
// password: admin123

(function(){
  // simple utilities
  const qs = (s, root=document) => root.querySelector(s);
  const qsa = (s, root=document) => Array.from(root.querySelectorAll(s));
  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleString();
  };

  // app root
  const main = qs('#main');
  const topActions = qs('#topActions');

  // stored data key
  const STORAGE_KEY = 'innovillage_complaints_v1';
  const USER_KEY = 'innovillage_user_v1';

  // categories
  const CATS = [
    { id:'water', name:'Water Supply' },
    { id:'electricity', name:'Electricity' },
    { id:'streetlight', name:'Street Lights' },
    { id:'health', name:'Health Emergency' },
    { id:'crime', name:'Criminal Activity' }
  ];

  // load/save
  function loadData(){
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  }
  function saveData(data){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function saveUser(user){
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  function loadUser(){ const r = localStorage.getItem(USER_KEY); return r ? JSON.parse(r) : null; }

  // global state
  let complaints = loadData();
  let currentUser = loadUser(); // { type: 'admin' | 'user', name, village? }

  // update top bar actions
  function renderTopBar(){
    topActions.innerHTML = '';
    if(!currentUser){
      const loginBtn = document.createElement('button');
      loginBtn.className='btn';
      loginBtn.textContent='Login';
      loginBtn.onclick = () => showLogin();
      topActions.appendChild(loginBtn);
    } else {
      const who = document.createElement('div');
      who.style.fontWeight='700';
      who.style.marginRight='10px';
      who.textContent = currentUser.type === 'admin' ? `Gramsevak` : `${currentUser.name} • ${currentUser.village}`;
      topActions.appendChild(who);

      const logout = document.createElement('button');
      logout.className='btn alt';
      logout.textContent='Logout';
      logout.onclick = () => {
        currentUser = null;
        saveUser(null);
        renderTopBar();
        showHome();
      };
      topActions.appendChild(logout);
    }
  }

  // Home / landing
  function showHome(){
    main.innerHTML = `
      <div class="container">
        <div class="card">
          <div class="header">
            <div>
              <div class="h1">Welcome to InnoVillage</div>
              <div class="p-muted">A simple Gram Panchayat help portal. Villagers can request help — Gramsevak can manage and respond.</div>
            </div>
            <div>
              <button id="getStarted" class="btn">Get Started</button>
            </div>
          </div>
          <div style="margin-top:18px;display:flex;gap:12px;flex-wrap:wrap">
            <div class="card" style="padding:14px;min-width:260px;flex:1">
              <strong>How villagers use</strong>
              <p class="p-muted" style="margin:8px 0">Login as Villager → Report a problem → Track status and chat with Gram Panchayat for updates.</p>
            </div>
            <div class="card" style="padding:14px;min-width:260px;width:320px">
              <strong>Admin (Gramsevak)</strong>
              <p class="p-muted" style="margin:8px 0">Login as <code>gramsevak / admin123</code> to view and manage complaints.</p>
            </div>
          </div>
        </div>

        <div class="grid cols-3" style="margin-top:18px">
          <div class="card">
            <div class="h1">Report Categories</div>
            <div class="cat-grid" id="homeCats" style="margin-top:12px"></div>
          </div>

          <div class="card">
            <div class="h1">Latest Complaints</div>
            <div id="homeComplaints" style="margin-top:12px"></div>
          </div>

          <div class="card">
            <div class="h1">Quick Actions</div>
            <div style="margin-top:12px" class="controls">
              <button class="btn" id="toLogin">Login / Register</button>
              <button class="btn alt" id="viewAll">View All Complaints</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // populate categories
    const homeCats = qs('#homeCats');
    CATS.forEach(c => {
      const el = document.createElement('div');
      el.className='cat';
      el.textContent = c.name;
      homeCats.appendChild(el);
    });

    // latest complaints (5)
    const homeComplaints = qs('#homeComplaints');
    const recent = complaints.slice().sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt)).slice(0,5);
    if(recent.length===0){
      homeComplaints.innerHTML = '<div class="p-muted">No complaints yet. Be the first to report.</div>';
    } else {
      recent.forEach(r=>{
        const box = document.createElement('div');
        box.className='complaint-card';
        box.style.marginBottom='8px';
        box.innerHTML = `
          <div style="display:flex;justify-content:space-between;gap:10px">
            <div>
              <div style="font-weight:700">${r.category}</div>
              <div class="p-muted" style="font-size:13px">${r.location} · ${r.userVillage}</div>
            </div>
            <div style="text-align:right">
              <small class="p-muted">${formatDate(r.submittedAt)}</small>
              <div style="margin-top:6px">${statusBadgeEl(r.status)}</div>
            </div>
          </div>
        `;
        homeComplaints.appendChild(box);
      });
    }

    qs('#getStarted').onclick = () => {
      if(currentUser){
        if(currentUser.type === 'admin') showAdminDashboard();
        else showUserDashboard();
      } else {
        showLogin();
      }
    };
    qs('#toLogin').onclick = () => showLogin();
    qs('#viewAll').onclick = () => {
      if(currentUser && currentUser.type === 'admin') showAdminDashboard();
      else showAllPublicList();
    };
  }

  // small helper to get badge HTML
  function statusBadgeEl(status){
    if(status==='pending') return '<span class="badge pending">Pending</span>';
    if(status==='in-progress') return '<span class="badge inprogress">In Progress</span>';
    return '<span class="badge resolved">Resolved</span>';
  }

  // Show public list if not admin
  function showAllPublicList(){
    main.innerHTML = `<div class="container"><div class="card"><div class="h1">All Complaints (Public)</div>
    <div style="margin-top:12px" id="publicList"></div>
    <div style="margin-top:12px"><button class="btn alt" id="backHome">← Back</button></div>
    </div></div>`;

    const list = qs('#publicList');
    const sorted = complaints.slice().sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt));
    if(sorted.length===0) list.innerHTML = '<div class="p-muted">No complaints yet</div>';
    else {
      sorted.forEach(c=>{
        const el = document.createElement('div');
        el.className='complaint-card';
        el.style.marginBottom='10px';
        el.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:start">
            <div style="flex:1">
              <div style="font-weight:700">${c.category}</div>
              <small class="p-muted">${c.userName} · ${c.userVillage} · ${c.location}</small>
              <p style="margin-top:8px">${escapeHtml(c.description)}</p>
            </div>
            <div style="text-align:right">
              ${statusBadgeEl(c.status)}<br/>
              <small class="p-muted">${formatDate(c.submittedAt)}</small>
            </div>
          </div>
        `;
        list.appendChild(el);
      });
    }
    qs('#backHome').onclick = showHome;
  }

  // login / register page
  function showLogin(){
    main.innerHTML = `
      <div class="container">
        <div class="card">
          <div class="header">
            <div>
              <div class="h1">Sign in as</div>
              <div class="p-muted">Choose villager or Gramsevak (admin)</div>
            </div>
            <div>
              <button class="btn alt" id="backHome2">← Home</button>
            </div>
          </div>

          <div class="login-choices">
            <div class="login-card card" id="villagerBox">
              <div style="font-weight:700;margin-bottom:6px">Villager / User</div>
              <div class="p-muted">Report problems, track status and chat with Gram Panchayat.</div>
              <div style="margin-top:12px">
                <form id="villagerForm">
                  <div class="form-row">
                    <label>Name</label><input type="text" name="name" required />
                  </div>
                  <div class="form-row">
                    <label>Village</label><input type="text" name="village" required />
                  </div>
                  <div style="display:flex;gap:8px;align-items:center">
                    <button class="btn" type="submit">Enter as Villager</button>
                    <button class="btn alt" id="toVillagerDashboard" type="button">Continue</button>
                  </div>
                </form>
              </div>
            </div>

            <div class="login-card card" id="adminBox">
              <div style="font-weight:700;margin-bottom:6px">Gramsevak (Admin)</div>
              <div class="p-muted">Manage problems and respond to villagers.</div>
              <div style="margin-top:12px">
                <form id="adminForm">
                  <div class="form-row"><label>Username</label><input type="text" name="username" placeholder="gramsevak" required /></div>
                  <div class="form-row"><label>Password</label><input type="password" name="password" placeholder="admin123" required /></div>
                  <div style="display:flex;gap:8px;align-items:center">
                    <button class="btn" type="submit">Login as Admin</button>
                  </div>
                </form>
              </div>
            </div>
          </div>

        </div>
      </div>
    `;

    qs('#backHome2').onclick = showHome;
    qs('#villagerForm').onsubmit = (e) => {
      e.preventDefault();
      const form = e.target;
      const name = form.name.value.trim();
      const village = form.village.value.trim();
      if(!name || !village) return alert('Enter name and village');
      currentUser = { type:'user', name, village };
      saveUser(currentUser);
      renderTopBar();
      showUserDashboard();
    };

    qs('#adminForm').onsubmit = (e) => {
      e.preventDefault();
      const form = e.target;
      const user = form.username.value.trim();
      const pass = form.password.value;
      // demo credential check
      if(user === 'gramsevak' && pass === 'admin123'){
        currentUser = { type:'admin', name:'Gramsevak' };
        saveUser(currentUser);
        renderTopBar();
        showAdminDashboard();
      } else {
        alert('Invalid admin credentials. Demo: gramsevak / admin123');
      }
    };
  }

  // user (villager) dashboard
  function showUserDashboard(){
    main.innerHTML = `
      <div class="container">
        <div class="card header">
          <div>
            <div class="h1">Welcome, ${escapeHtml(currentUser.name)}</div>
            <div class="p-muted">${escapeHtml(currentUser.village)}</div>
          </div>
          <div>
            <button class="btn alt" id="toHomeFromUser">← Home</button>
          </div>
        </div>

        <div class="grid cols-2" style="margin-top:18px">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-weight:700">Report a Problem</div>
                <div class="p-muted" style="font-size:13px">Choose category, enter location and description</div>
              </div>
            </div>

            <form id="complaintForm" style="margin-top:12px">
              <div class="form-row">
                <label>Category</label>
                <select name="category" required>
                  <option value="">Select category</option>
                  ${CATS.map(c=>`<option value="${c.name}">${c.name}</option>`).join('')}
                </select>
              </div>
              <div class="form-row">
                <label>Location (Street/Area)</label>
                <input type="text" name="location" required />
              </div>
              <div class="form-row">
                <label>Urgency</label>
                <select name="urgency" required>
                  <option value="low">Low</option>
                  <option value="medium" selected>Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div class="form-row">
                <label>Description</label>
                <textarea name="description" placeholder="Describe the issue..." required></textarea>
              </div>

              <div style="display:flex;gap:10px">
                <button class="btn" type="submit">Submit</button>
                <button class="btn alt" id="viewMyComplaints" type="button">My Complaints</button>
              </div>
            </form>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-weight:700">Quick Actions</div>
                <div class="p-muted" style="font-size:13px">Jump to your complaints or contact Gram Panchayat</div>
              </div>
            </div>

            <div style="margin-top:12px" class="controls">
              <button class="btn" id="openMyComplaints">Open My Complaints</button>
              <button class="btn alt" id="openPublic">View Community Complaints</button>
            </div>
          </div>
        </div>

        <div style="margin-top:18px" id="myComplaintsContainer"></div>
      </div>
    `;

    qs('#toHomeFromUser').onclick = showHome;

    qs('#complaintForm').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      const newC = {
        id: 'c_' + Date.now(),
        category: f.category.value,
        location: f.location.value,
        urgency: f.urgency.value,
        description: f.description.value,
        userName: currentUser.name,
        userVillage: currentUser.village,
        status: 'pending',
        submittedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        remarks: '',
        messages: [] // {sender:'user'|'admin', text, at}
      };
      complaints.push(newC);
      saveData(complaints);
      alert('Complaint submitted successfully');
      showUserDashboard();
    };

    qs('#viewMyComplaints').onclick = renderMyComplaints;
    qs('#openMyComplaints').onclick = renderMyComplaints;
    qs('#openPublic').onclick = showAllPublicList;

    // initial render my complaints
    renderMyComplaints();
  }

  // render list of current user's complaints and chat option
  function renderMyComplaints(){
    const container = qs('#myComplaintsContainer');
    const my = complaints.filter(c => c.userName === currentUser.name);
    container.innerHTML = `<div class="card"><div class="h1">My Complaints</div><div id="myList" style="margin-top:12px"></div></div>`;
    const list = qs('#myList');

    if(my.length===0) {
      list.innerHTML = '<div class="p-muted">You have not submitted any complaints yet.</div>';
      return;
    }

    my.slice().sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt)).forEach(c=>{
      const el = document.createElement('div');
      el.className='complaint-card';
      el.style.marginBottom='10px';
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between">
          <div style="flex:1">
            <div style="font-weight:700">${c.category} <small class="p-muted">· ${c.location}</small></div>
            <div class="p-muted" style="margin-top:6px">${c.description}</div>
            ${c.remarks ? `<div style="margin-top:8px;padding:8px;border-radius:8px;background:#f1f8ff"><strong>Reply:</strong> ${escapeHtml(c.remarks)}</div>` : ''}
          </div>
          <div style="text-align:right">
            ${statusBadgeEl(c.status)}<br/>
            <small class="p-muted">${formatDate(c.submittedAt)}</small>
            <div style="margin-top:8px">
              <button class="btn small" data-open="${c.id}">Open</button>
            </div>
          </div>
        </div>
      `;
      list.appendChild(el);
    });

    // attach open handlers
    qsa('button[data-open]').forEach(btn => {
      btn.onclick = (ev) => {
        const id = ev.target.getAttribute('data-open');
        openComplaintChat(id, 'user');
      };
    });
  }

  // open complaint chat / detail (mode: 'user' or 'admin')
  function openComplaintChat(id, mode='user'){
    const c = complaints.find(x=>x.id===id);
    if(!c) return alert('Complaint not found');
    // replace main with detail
    main.innerHTML = `
      <div class="container">
        <div class="card header">
          <div>
            <div style="font-weight:700">${escapeHtml(c.category)}</div>
            <div class="p-muted">${escapeHtml(c.location)} • ${escapeHtml(c.userVillage)}</div>
          </div>
          <div>
            <button class="btn alt" id="backTo${mode==='admin'?'Admin':'User'}">← Back</button>
          </div>
        </div>

        <div class="grid cols-2" style="margin-top:12px">
          <div class="card">
            <div style="font-weight:700">Complaint Details</div>
            <div class="p-muted" style="margin-top:8px">Submitted: ${formatDate(c.submittedAt)}</div>
            <div style="margin-top:12px"><strong>Description</strong><p class="p-muted" style="margin-top:8px">${escapeHtml(c.description)}</p></div>
            <div style="margin-top:12px"><strong>Urgency</strong><div class="p-muted" style="margin-top:6px">${escapeHtml(c.urgency)}</div></div>
            <div style="margin-top:12px"><strong>Status</strong><div style="margin-top:6px">${statusBadgeEl(c.status)}</div></div>
          </div>

          <div class="card">
            <div style="font-weight:700">Chat / Communication</div>
            <div style="margin-top:8px" id="chatBox"></div>
            <div class="controls" style="margin-top:8px">
              <input type="text" id="chatInput" placeholder="${mode==='admin'?'Reply to villager...':'Message Gram Panchayat...'}" />
              <button class="btn" id="sendChat">Send</button>
            </div>

            ${mode === 'admin' ? `
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn small" id="markInProgress">Mark In Progress</button>
              <button class="btn small" id="markResolved">Mark Resolved</button>
              <button class="btn alt small" id="backToAdmin">Back to Dashboard</button>
            </div>` : `
            <div style="margin-top:12px">
              <button class="btn alt small" id="backToUser">Back to My Complaints</button>
            </div>`}
          </div>
        </div>
      </div>
    `;

    qs(`#backTo${mode==='admin'?'Admin':'User'}`).onclick = () => {
      if(mode==='admin') showAdminDashboard();
      else showUserDashboard();
    };

    // render chat messages
    function renderChat(){
      const box = qs('#chatBox');
      box.innerHTML = `<div class="chat"></div>`;
      const chat = qs('.chat', box);
      c.messages.forEach(m=>{
        const mEl = document.createElement('div');
        mEl.className = 'msg ' + (m.sender==='admin' ? 'admin' : 'villager');
        mEl.innerHTML = `<div style="font-size:13px">${escapeHtml(m.text)}</div><small class="p-muted" style="display:block;margin-top:6px">${formatDate(m.at)} • ${m.sender==='admin'?'Gramsevak':'You'}</small>`;
        chat.appendChild(mEl);
      });
      // if no messages show note
      if(c.messages.length===0) {
        const chatEl = qs('.chat');
        const note = document.createElement('div');
        note.className='p-muted';
        note.style.padding='6px';
        note.textContent = 'No messages yet. Use the input below to send a message.';
        chatEl.appendChild(note);
      }

      // scroll to bottom
      const chatEl = qs('.chat');
      chatEl.scrollTop = chatEl.scrollHeight;
    }

    renderChat();

    // send message
    qs('#sendChat').onclick = () => {
      const text = qs('#chatInput').value.trim();
      if(!text) return;
      const msg = { sender: mode==='admin' ? 'admin' : 'user', text, at: new Date().toISOString() };
      c.messages.push(msg);
      c.updatedAt = new Date().toISOString();
      saveData(complaints);
      qs('#chatInput').value='';
      renderChat();
      alert('Message sent');
    };

    if(mode==='admin'){
      qs('#markInProgress').onclick = () => {
        c.status = 'in-progress';
        c.updatedAt = new Date().toISOString();
        saveData(complaints);
        alert('Marked In Progress');
        openComplaintChat(id, 'admin'); // reload view
      };
      qs('#markResolved').onclick = () => {
        const resNote = prompt('Enter resolution note (optional):', 'Issue resolved');
        c.status = 'resolved';
        c.remarks = resNote || '';
        c.updatedAt = new Date().toISOString();
        saveData(complaints);
        alert('Marked Resolved');
        openComplaintChat(id, 'admin');
      };
    }
  }

  // admin dashboard
  function showAdminDashboard(){
    const pending = complaints.filter(c=>c.status==='pending').length;
    const inProg = complaints.filter(c=>c.status==='in-progress').length;
    const resolved = complaints.filter(c=>c.status==='resolved').length;

    main.innerHTML = `
      <div class="container">
        <div class="card header">
          <div>
            <div class="h1">Admin Dashboard</div>
            <div class="p-muted">Gramsevak • Manage village complaints</div>
          </div>
          <div>
            <button class="btn alt" id="toHomeFromAdmin">← Home</button>
          </div>
        </div>

        <div style="margin-top:18px" class="grid cols-3">
          <div class="card">
            <div style="font-weight:700">Total Complaints</div>
            <div style="font-size:28px;margin-top:8px">${complaints.length}</div>
          </div>
          <div class="card">
            <div style="font-weight:700">Pending</div>
            <div style="font-size:28px;margin-top:8px">${pending}</div>
          </div>
          <div class="card">
            <div style="font-weight:700">In Progress</div>
            <div style="font-size:28px;margin-top:8px">${inProg}</div>
          </div>
        </div>

        <div style="margin-top:18px" class="card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div style="font-weight:700">All Complaints</div>
            <div class="filters">
              <select id="filterStatus">
                <option value="">All status</option>
                <option value="pending">Pending</option>
                <option value="in-progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
              <select id="filterCategory">
                <option value="">All categories</option>
                ${CATS.map(c=>`<option value="${c.name}">${c.name}</option>`).join('')}
              </select>
              <button class="btn small" id="applyFilter">Apply</button>
            </div>
          </div>

          <div id="adminList" style="margin-top:12px"></div>
        </div>
      </div>
    `;

    qs('#toHomeFromAdmin').onclick = showHome;
    qs('#applyFilter').onclick = renderAdminList;
    renderAdminList();
  }

  function renderAdminList(){
    const status = qs('#filterStatus').value;
    const cat = qs('#filterCategory').value;
    let listData = complaints.slice().sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt));
    if(status) listData = listData.filter(x=>x.status===status);
    if(cat) listData = listData.filter(x=>x.category===cat);

    const container = qs('#adminList');
    if(listData.length===0){
      container.innerHTML = '<div class="p-muted">No complaints matching filters.</div>';
      return;
    }

    container.innerHTML = '';
    listData.forEach(c=>{
      const el = document.createElement('div');
      el.className='complaint-card';
      el.style.marginBottom='10px';
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between">
          <div style="flex:1">
            <div style="font-weight:700">${c.category} <small class="p-muted">· ${c.location}</small></div>
            <div class="p-muted" style="margin-top:6px">${c.description}</div>
            <div style="margin-top:8px" class="p-muted small">By ${c.userName} · ${c.userVillage}</div>
            ${c.remarks ? `<div style="margin-top:8px;padding:8px;border-radius:8px;background:#f1f8ff"><strong>Your note:</strong> ${escapeHtml(c.remarks)}</div>`: ''}
          </div>
          <div style="text-align:right">
            ${statusBadgeEl(c.status)}<br/>
            <small class="p-muted">${formatDate(c.submittedAt)}</small>
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;align-items:flex-end">
              <button class="btn small" data-open="${c.id}">Open</button>
            </div>
          </div>
        </div>
      `;
      container.appendChild(el);
    });

    qsa('button[data-open]').forEach(b=>{
      b.onclick = (ev) => {
        const id = ev.target.getAttribute('data-open');
        openComplaintChat(id, 'admin');
      };
    });
  }

  // small helper to escape text (simple)
  function escapeHtml(s){
    if(!s) return '';
    return String(s)
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;')
      .replace(/'/g,'&#039;');
  }

  // initial boot
  function init(){
    complaints = loadData();
    currentUser = loadUser();
    renderTopBar();
    showHome();
  }

  init();

})();
