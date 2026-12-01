// ===== CI/CD 시연용 버전 문구: 이 한 줄만 바꿔서 push 하면 된다 =====
const APP_VERSION = 'v1';

// API는 반드시 상대경로로 호출 (로컬: nginx가 backend로 프록시 / k8s: Ingress가 /api를 backend로 라우팅)
const API = '/api/posts';

const form = document.getElementById('post-form');
const idInput = document.getElementById('post-id');
const titleInput = document.getElementById('title');
const authorInput = document.getElementById('author');
const contentInput = document.getElementById('content');
const submitBtn = document.getElementById('submit-btn');
const cancelBtn = document.getElementById('cancel-btn');
const errorBox = document.getElementById('error');
const list = document.getElementById('post-list');

document.getElementById('version').textContent = APP_VERSION;

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `요청 실패 (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function loadPosts() {
  try {
    const posts = await request(API);
    list.innerHTML = posts.length === 0
      ? '<p>게시글이 없습니다.</p>'
      : posts.map(p => `
        <div class="post">
          <h3>${escapeHtml(p.title)}</h3>
          <div class="meta">#${p.id} · ${escapeHtml(p.author || '익명')} · ${p.createdAt?.replace('T', ' ').slice(0, 16)}</div>
          <div class="content">${escapeHtml(p.content)}</div>
          <div class="buttons">
            <button onclick="editPost(${p.id})">수정</button>
            <button onclick="deletePost(${p.id})">삭제</button>
          </div>
        </div>`).join('');
  } catch (e) {
    list.innerHTML = `<p id="error">목록을 불러오지 못했습니다: ${escapeHtml(e.message)}</p>`;
  }
}

// 수정: 단건 조회 후 폼에 불러오기
async function editPost(id) {
  try {
    const p = await request(`${API}/${id}`);
    idInput.value = p.id;
    titleInput.value = p.title;
    authorInput.value = p.author || '';
    contentInput.value = p.content;
    submitBtn.textContent = '수정 저장';
    cancelBtn.hidden = false;
    window.scrollTo(0, 0);
  } catch (e) {
    alert(e.message);
  }
}

async function deletePost(id) {
  if (!confirm(`#${id} 글을 삭제할까요?`)) return;
  try {
    await request(`${API}/${id}`, { method: 'DELETE' });
    loadPosts();
  } catch (e) {
    alert(e.message);
  }
}

function resetForm() {
  form.reset();
  idInput.value = '';
  submitBtn.textContent = '작성';
  cancelBtn.hidden = true;
  errorBox.textContent = '';
}

// 작성(POST) 또는 수정(PUT)
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = JSON.stringify({
    title: titleInput.value,
    author: authorInput.value,
    content: contentInput.value,
  });
  const id = idInput.value;
  try {
    await request(id ? `${API}/${id}` : API, { method: id ? 'PUT' : 'POST', body });
    resetForm();
    loadPosts();
  } catch (err) {
    errorBox.textContent = err.message;
  }
});

cancelBtn.addEventListener('click', resetForm);

loadPosts();
