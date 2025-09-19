// Global state management
let currentUser = null;
let currentPage = 'auth';
let socket = null;
let currentConversation = null;

// API base URL
const API_BASE = 'http://localhost:5000/api';

// Initialize Socket.IO
function initializeSocket() {
    if (typeof io === 'undefined') {
        console.log('Socket.IO no está disponible aún, reintentando...');
        setTimeout(initializeSocket, 100);
        return;
    }
    
    if (socket) {
        socket.disconnect();
    }
    
    socket = io('http://localhost:5000');
    
    socket.on('connect', () => {
        console.log('Conectado al servidor de chat');
    });
    
    socket.on('receive_message', (message) => {
        if (currentConversation && message.conversation_id == currentConversation.id) {
            displayNewMessage(message);
        }
        updateConversationsList();
        updateNotificationBadges();
    });
    
    socket.on('disconnect', () => {
        console.log('Desconectado del servidor de chat');
    });
}

// DOM elements
const elements = {
    // Navigation
    navbar: document.getElementById('navbar'),
    navLinks: document.querySelectorAll('.nav-link'),
    userAvatar: document.getElementById('user-avatar'),
    dropdownMenu: document.getElementById('dropdown-menu'),
    avatarImg: document.getElementById('avatar-img'),
    
    // Pages
    authPage: document.getElementById('auth-page'),
    feedPage: document.getElementById('feed-page'),
    profilePage: document.getElementById('profile-page'),
    
    // Auth forms
    loginForm: document.getElementById('login-form'),
    registerForm: document.getElementById('register-form'),
    loginFormElement: document.getElementById('login-form-element'),
    registerFormElement: document.getElementById('register-form-element'),
    showRegister: document.getElementById('show-register'),
    showLogin: document.getElementById('show-login'),
    
    // Role selector
    roleButtons: document.querySelectorAll('.role-btn'),
    registerRole: document.getElementById('register-role'),
    
    // Post creation
    postInput: document.getElementById('post-input'),
    postActionBtns: document.querySelectorAll('.post-action-btn'),
    createPostModal: document.getElementById('create-post-modal'),
    createPostForm: document.getElementById('create-post-form'),
    postType: document.getElementById('post-type'),
    salaryGroup: document.getElementById('salary-group'),
    
    // Profile
    editProfileBtn: document.getElementById('edit-profile-btn'),
    editProfileModal: document.getElementById('edit-profile-modal'),
    editProfileForm: document.getElementById('edit-profile-form'),
    
    // Containers
    postsContainer: document.getElementById('posts-container'),
    historyList: document.getElementById('history-list'),
    ratingsList: document.getElementById('ratings-list'),
    
    // Loading and notifications
    loading: document.getElementById('loading'),
    toast: document.getElementById('toast')
};

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    checkAuthStatus();
});

function initializeApp() {
    try {
        // Check if user is logged in
        const token = localStorage.getItem('token');
        if (token) {
            currentUser = { token };
            initializeSocket();
            showPage('feed');
            loadUserData().catch(err => console.error('Error loading user data:', err));
            loadNotifications().catch(err => console.error('Error loading notifications:', err));
            loadConversations().catch(err => console.error('Error loading conversations:', err));
        } else {
            showPage('auth');
        }
    } catch (error) {
        console.error('Error initializing app:', error);
        showPage('auth');
    }
}

function setupEventListeners() {
    try {
        // Auth form switching
        elements.showRegister?.addEventListener('click', (e) => {
            e.preventDefault();
            elements.loginForm?.classList.add('hidden');
            elements.registerForm?.classList.remove('hidden');
        });

        elements.showLogin?.addEventListener('click', (e) => {
            e.preventDefault();
            elements.registerForm?.classList.add('hidden');
            elements.loginForm?.classList.remove('hidden');
        });

    // Role selection
    elements.roleButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.roleButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            elements.registerRole.value = btn.dataset.role;
        });
    });

    // Form submissions
    elements.loginFormElement?.addEventListener('submit', handleLogin);
    elements.registerFormElement?.addEventListener('submit', handleRegister);
    elements.createPostForm?.addEventListener('submit', handleCreatePost);
    elements.editProfileForm?.addEventListener('submit', handleEditProfile);

    // Navigation
    elements.navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            if (page) {
                showPage(page);
                updateActiveNavLink(link);
            }
        });
    });

    // User menu dropdown
    elements.userAvatar?.addEventListener('click', () => {
        elements.dropdownMenu.classList.toggle('show');
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!elements.userAvatar?.contains(e.target)) {
            elements.dropdownMenu?.classList.remove('show');
        }
    });

    // Dropdown menu actions
    elements.dropdownMenu?.addEventListener('click', (e) => {
        e.preventDefault();
        const action = e.target.dataset.action;
        if (action === 'logout') {
            handleLogout();
        } else if (action === 'profile') {
            showPage('profile');
        }
        elements.dropdownMenu.classList.remove('show');
    });

    // Post creation
    elements.postInput?.addEventListener('click', () => {
        showModal('create-post-modal');
    });

    elements.postActionBtns?.forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.dataset.type;
            showModal('create-post-modal');
            elements.postType.value = type;
            toggleSalaryField();
        });
    });

    // Post type change
    elements.postType?.addEventListener('change', toggleSalaryField);

    // Profile editing
    elements.editProfileBtn?.addEventListener('click', () => {
        showModal('edit-profile-modal');
        loadProfileDataForEdit();
    });

    // Modal close buttons
    document.querySelectorAll('.modal-close, #cancel-edit, #cancel-post').forEach(btn => {
        btn.addEventListener('click', () => {
            closeAllModals();
        });
    });

    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            switchTab(tab);
        });
    });
    
    // History tab switching
    document.addEventListener('click', (e) => {
        if (e.target.matches('.history-tab-btn')) {
            const historyTab = e.target.dataset.historyTab;
            switchHistoryTab(historyTab);
        }
    });
    
    // Chat functionality
    document.getElementById('send-message-btn')?.addEventListener('click', sendMessage);
    document.getElementById('chat-input')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    document.getElementById('chat-close-btn')?.addEventListener('click', () => {
        closeChat();
    });

        // Quick actions
        document.addEventListener('click', (e) => {
            const action = e.target.closest('[data-action]')?.dataset.action;
            if (action === 'create-post') {
                showModal('create-post-modal');
            } else if (action === 'view-history') {
                showPage('profile');
                switchTab('history');
            }
        });
    } catch (error) {
        console.error('Error setting up event listeners:', error);
    }
}

// Authentication functions
async function handleLogin(e) {
    e.preventDefault();
    showLoading(true);

    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('token', data.token);
            currentUser = { token: data.token };
            initializeSocket();
            showToast('¡Bienvenido de vuelta!', 'success');
            showPage('feed');
            loadUserData();
            loadNotifications();
            loadConversations();
        } else {
            showToast(data.msg || 'Error al iniciar sesión', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('Error de conexión', 'error');
    } finally {
        showLoading(false);
    }
}

async function handleRegister(e) {
    e.preventDefault();
    showLoading(true);

    const nombre = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const rol_id = parseInt(elements.registerRole.value);

    try {
        const response = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ nombre, email, password, rol_id })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('token', data.token);
            currentUser = { token: data.token };
            initializeSocket();
            showToast('¡Cuenta creada exitosamente!', 'success');
            showPage('feed');
            loadUserData();
            loadNotifications();
            loadConversations();
        } else {
            showToast(data.msg || 'Error al crear cuenta', 'error');
        }
    } catch (error) {
        console.error('Register error:', error);
        showToast('Error de conexión', 'error');
    } finally {
        showLoading(false);
    }
}

function handleLogout() {
    localStorage.removeItem('token');
    currentUser = null;
    if (socket) {
        socket.disconnect();
        socket = null;
    }
    currentConversation = null;
    showPage('auth');
    showToast('Sesión cerrada', 'info');
}

// User data functions
async function loadUserData() {
    try {
        // Load user profile
        const userResponse = await apiCall('/profile/me');
        if (userResponse) {
            updateUserInterface(userResponse);
        }

        // Load posts for feed
        if (currentPage === 'feed') {
            loadPosts();
        }
    } catch (error) {
        console.error('Error loading user data:', error);
    }
}

async function loadPosts() {
    try {
        const posts = await apiCall('/posts');
        displayPosts(posts);
    } catch (error) {
        console.error('Error loading posts:', error);
        showToast('Error al cargar publicaciones', 'error');
    }
}

function displayPosts(posts) {
    if (!elements.postsContainer) return;

    elements.postsContainer.innerHTML = '';

    posts.forEach(post => {
        const postElement = createPostElement(post);
        elements.postsContainer.appendChild(postElement);
    });
}

function createPostElement(post) {
    const postDiv = document.createElement('div');
    postDiv.className = 'post-card';
    
    const typeIcon = post.tipo === 'servicio' ? 'fas fa-tools' : 'fas fa-briefcase';
    const typeText = post.tipo === 'servicio' ? 'Servicio' : 'Vacante';
    
    postDiv.innerHTML = `
        <div class="post-header">
            <img src="${post.foto_perfil_url || 'https://via.placeholder.com/50'}" alt="Avatar">
            <div class="post-author">
                <h4>${post.autor}</h4>
                <p><i class="${typeIcon}"></i> ${typeText} • ${formatDate(post.fecha_publicacion)}</p>
            </div>
        </div>
        <div class="post-content">
            <h3>${post.titulo}</h3>
            <p>${post.descripcion}</p>
            ${post.ubicacion ? `<p><i class="fas fa-map-marker-alt"></i> ${post.ubicacion}</p>` : ''}
            ${post.salario ? `<p><i class="fas fa-dollar-sign"></i> $${post.salario}</p>` : ''}
            ${post.categoria ? `<p><i class="fas fa-tag"></i> ${post.categoria}</p>` : ''}
        </div>
        <div class="post-actions-bottom">
            ${post.tipo === 'vacante' ? `
                <button class="post-action" onclick="applyToJob(${post.id})">
                    <i class="fas fa-paper-plane"></i>
                    Postularme
                </button>
            ` : `
                <button class="post-action" onclick="hireService(${post.id})">
                    <i class="fas fa-handshake"></i>
                    Contratar
                </button>
                <button class="post-action" onclick="contactService(${post.usuario_id})">
                    <i class="fas fa-envelope"></i>
                    Contactar
                </button>
            `}
            <button class="post-action" onclick="sharePost(${post.id})">
                <i class="fas fa-share"></i>
                Compartir
            </button>
        </div>
    `;

    return postDiv;
}

// Post creation functions
async function handleCreatePost(e) {
    e.preventDefault();
    showLoading(true);

    const formData = {
        tipo: document.getElementById('post-type').value,
        titulo: document.getElementById('post-title').value,
        descripcion: document.getElementById('post-description').value,
        ubicacion: document.getElementById('post-location').value,
        categoria: document.getElementById('post-category').value
    };

    // Add salary for job postings
    if (formData.tipo === 'vacante') {
        const salary = document.getElementById('post-salary').value;
        if (salary) {
            formData.salario = parseFloat(salary);
        }
    }

    try {
        const response = await apiCall('/posts', 'POST', formData);
        if (response) {
            showToast('Publicación creada exitosamente', 'success');
            closeAllModals();
            document.getElementById('create-post-form').reset();
            loadPosts(); // Reload posts
        }
    } catch (error) {
        console.error('Error creating post:', error);
        showToast('Error al crear publicación', 'error');
    } finally {
        showLoading(false);
    }
}

function toggleSalaryField() {
    const postType = elements.postType?.value;
    const salaryGroup = elements.salaryGroup;
    
    if (salaryGroup) {
        salaryGroup.style.display = postType === 'vacante' ? 'block' : 'none';
    }
}

// Job application functions
async function applyToJob(jobId) {
    if (!currentUser) {
        showToast('Debes iniciar sesión para postularte', 'error');
        return;
    }

    showLoading(true);

    try {
        const response = await apiCall(`/posts/${jobId}/apply`, 'POST');
        if (response) {
            showToast('¡Postulación enviada exitosamente!', 'success');
        }
    } catch (error) {
        console.error('Error applying to job:', error);
        showToast('Error al enviar postulación', 'error');
    } finally {
        showLoading(false);
    }
}

// Profile functions
async function loadProfileDataForEdit() {
    try {
        const profile = await apiCall('/profile/me');
        if (profile) {
            document.getElementById('edit-bio').value = profile.biografia || '';
            document.getElementById('edit-location').value = profile.ubicacion || '';
            document.getElementById('edit-availability').value = profile.disponibilidad || 'inmediata';
            document.getElementById('edit-skills').value = profile.habilidades ? profile.habilidades.join(', ') : '';
        }
    } catch (error) {
        console.error('Error loading profile for edit:', error);
    }
}

async function handleEditProfile(e) {
    e.preventDefault();
    showLoading(true);

    const profileData = {
        biografia: document.getElementById('edit-bio').value,
        ubicacion: document.getElementById('edit-location').value,
        disponibilidad: document.getElementById('edit-availability').value,
        habilidades: document.getElementById('edit-skills').value.split(',').map(s => s.trim()).filter(s => s)
    };

    try {
        const response = await apiCall('/profile/update', 'PUT', profileData);
        if (response) {
            showToast('Perfil actualizado exitosamente', 'success');
            closeAllModals();
            loadUserData();
        }
    } catch (error) {
        console.error('Error updating profile:', error);
        showToast('Error al actualizar perfil', 'error');
    } finally {
        showLoading(false);
    }
}

async function loadHistory() {
    try {
        const history = await apiCall('/history/my-applications');
        displayHistory(history);
    } catch (error) {
        console.error('Error loading history:', error);
    }
}

async function loadRatings() {
    if (!currentUser?.id) return;

    try {
        const ratings = await apiCall(`/ratings/${currentUser.id}`);
        displayRatings(ratings);
    } catch (error) {
        console.error('Error loading ratings:', error);
    }
}

function displayHistory(history) {
    if (!elements.historyList) return;

    elements.historyList.innerHTML = '';

    if (!history || history.length === 0) {
        elements.historyList.innerHTML = '<p>No hay historial disponible.</p>';
        return;
    }

    history.forEach(item => {
        const historyDiv = document.createElement('div');
        historyDiv.className = 'history-item';
        historyDiv.innerHTML = `
            <div class="history-icon">
                <i class="fas fa-briefcase"></i>
            </div>
            <div class="history-content">
                <h4>${item.titulo}</h4>
                <p>Tipo: ${item.tipo_contrato || 'No especificado'}</p>
            </div>
            <div class="history-date">
                ${formatDate(item.fecha_postulacion)}
            </div>
        `;
        elements.historyList.appendChild(historyDiv);
    });
}

function displayRatings(ratingsData) {
    if (!elements.ratingsList) return;

    elements.ratingsList.innerHTML = '';

    if (!ratingsData || !ratingsData.ratings || ratingsData.ratings.length === 0) {
        elements.ratingsList.innerHTML = '<p>No hay calificaciones disponibles.</p>';
        return;
    }

    // Show average rating
    const averageDiv = document.createElement('div');
    averageDiv.className = 'rating-summary';
    averageDiv.innerHTML = `
        <h4>Calificación Promedio: ${ratingsData.average}/5.0 (${ratingsData.total} reseñas)</h4>
        <div class="stars">
            ${generateStars(parseFloat(ratingsData.average))}
        </div>
    `;
    elements.ratingsList.appendChild(averageDiv);

    // Show individual ratings
    ratingsData.ratings.forEach(rating => {
        const ratingDiv = document.createElement('div');
        ratingDiv.className = 'rating-item';
        ratingDiv.innerHTML = `
            <div class="rating-header">
                <img src="https://via.placeholder.com/40" alt="Avatar">
                <div class="rating-info">
                    <h5>${rating.empleador_nombre}</h5>
                    <div class="rating-stars">
                        ${generateStars(rating.puntuacion)}
                    </div>
                </div>
            </div>
            ${rating.comentario ? `<div class="rating-comment">"${rating.comentario}"</div>` : ''}
            <div class="rating-date">${formatDate(rating.fecha_calificacion)}</div>
        `;
        elements.ratingsList.appendChild(ratingDiv);
    });
}

function generateStars(rating) {
    let stars = '';
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;

    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star"></i>';
    }

    if (hasHalfStar) {
        stars += '<i class="fas fa-star-half-alt"></i>';
    }

    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star"></i>';
    }

    return stars;
}

// UI Helper functions
function showPage(page) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    
    // Show selected page
    const pageElement = document.getElementById(`${page}-page`);
    if (pageElement) {
        pageElement.classList.remove('hidden');
        currentPage = page;
    }

    // Show/hide navbar based on page
    if (elements.navbar) {
        elements.navbar.style.display = page === 'auth' ? 'none' : 'block';
    }

    // Load page-specific data
    if (page === 'feed' && currentUser) {
        loadPosts();
    } else if (page === 'profile' && currentUser) {
        loadHistory();
        loadRatings();
    } else if (page === 'messages' && currentUser) {
        loadConversations();
    } else if (page === 'notifications' && currentUser) {
        loadNotifications();
    }
}

function updateActiveNavLink(activeLink) {
    elements.navLinks.forEach(link => link.classList.remove('active'));
    activeLink.classList.add('active');
}

function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('show');
    }
}

function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.remove('show');
    });
}

function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(`${tabName}-tab`).classList.add('active');

    // Load tab-specific data
    if (tabName === 'history') {
        loadHistory();
    } else if (tabName === 'ratings') {
        loadRatings();
    }
}

function showLoading(show) {
    if (elements.loading) {
        elements.loading.classList.toggle('show', show);
    }
}

function showToast(message, type = 'info') {
    if (!elements.toast) return;

    const toastMessage = elements.toast.querySelector('.toast-message');
    if (toastMessage) {
        toastMessage.textContent = message;
    }

    // Add type-specific styling
    elements.toast.className = `toast ${type}`;
    elements.toast.classList.add('show');

    // Auto-hide after 3 seconds
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 3000);
}

function updateUserInterface(userData) {
    // Update sidebar profile info
    const sidebarName = document.getElementById('sidebar-name');
    const sidebarRole = document.getElementById('sidebar-role');
    const sidebarAvatar = document.getElementById('sidebar-avatar');

    if (sidebarName) sidebarName.textContent = userData.nombre || 'Usuario';
    if (sidebarRole) {
        const roleNames = { 1: 'Trabajador', 2: 'Empresa', 3: 'Ambos' };
        sidebarRole.textContent = roleNames[userData.rol_id] || 'Usuario';
    }
    if (sidebarAvatar && userData.foto_perfil_url) {
        sidebarAvatar.src = userData.foto_perfil_url;
    }

    // Update navigation avatar
    if (elements.avatarImg && userData.foto_perfil_url) {
        elements.avatarImg.src = userData.foto_perfil_url;
    }

    // Update profile page
    const profileName = document.getElementById('profile-name');
    const profileBio = document.getElementById('profile-bio');
    const profileLocation = document.getElementById('profile-location-text');
    const profileAvatar = document.getElementById('profile-avatar-large');

    if (profileName) profileName.textContent = userData.nombre || 'Usuario';
    if (profileBio) profileBio.textContent = userData.biografia || 'Sin biografía disponible';
    if (profileLocation) profileLocation.textContent = userData.ubicacion || 'Ubicación no especificada';
    if (profileAvatar && userData.foto_perfil_url) {
        profileAvatar.src = userData.foto_perfil_url;
    }

    // Update skills
    const skillsList = document.getElementById('profile-skills');
    if (skillsList && userData.habilidades) {
        skillsList.innerHTML = '';
        userData.habilidades.forEach(skill => {
            const skillTag = document.createElement('span');
            skillTag.className = 'skill-tag';
            skillTag.textContent = skill;
            skillsList.appendChild(skillTag);
        });
    }

    // Store user ID for later use
    currentUser.id = userData.id;
}

// Utility functions
async function apiCall(endpoint, method = 'GET', data = null) {
    const token = localStorage.getItem('token');
    
    const config = {
        method,
        headers: {
            'Content-Type': 'application/json'
        }
    };

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    if (data && method !== 'GET') {
        config.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, config);
        
        if (response.status === 401) {
            // Token expired or invalid
            handleLogout();
            return null;
        }

        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.msg || 'API Error');
        }

        return result;
    } catch (error) {
        console.error('API call error:', error);
        throw error;
    }
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function checkAuthStatus() {
    const token = localStorage.getItem('token');
    if (token) {
        // Verify token is still valid
        apiCall('/profile/me').catch(() => {
            // Token is invalid
            handleLogout();
        });
    }
}

// Contract and messaging functions
async function hireService(serviceId) {
    if (!currentUser) {
        showToast('Debes iniciar sesión para contratar servicios', 'error');
        return;
    }

    const mensaje = prompt('Describe brevemente por qué quieres contratar este servicio:');
    if (!mensaje) return;

    showLoading(true);

    try {
        const response = await apiCall('/contracts/hire-service', 'POST', {
            publicacion_id: serviceId,
            mensaje: mensaje
        });
        
        if (response) {
            showToast('¡Servicio contratado exitosamente!', 'success');
            // Automatically open chat with the service provider
            if (response.conversacion_id) {
                showPage('messages');
                loadConversation(response.conversacion_id);
            }
        }
    } catch (error) {
        console.error('Error hiring service:', error);
        showToast('Error al contratar servicio', 'error');
    } finally {
        showLoading(false);
    }
}

async function contactService(userId) {
    if (!currentUser) {
        showToast('Debes iniciar sesión para contactar', 'error');
        return;
    }

    try {
        // Create or find conversation
        const conversation = await apiCall('/conversations/create', 'POST', {
            other_user_id: userId
        });
        
        if (conversation) {
            showPage('messages');
            loadConversation(conversation.id);
        }
    } catch (error) {
        console.error('Error creating conversation:', error);
        showToast('Error al iniciar conversación', 'error');
    }
}

function sharePost(postId) {
    if (navigator.share) {
        navigator.share({
            title: 'SeLoTengo - Publicación',
            text: 'Mira esta publicación en SeLoTengo',
            url: window.location.href
        });
    } else {
        navigator.clipboard.writeText(window.location.href);
        showToast('Enlace copiado al portapapeles', 'success');
    }
}

// Chat functions
async function loadConversations() {
    try {
        const conversations = await apiCall('/conversations');
        displayConversations(conversations);
    } catch (error) {
        console.error('Error loading conversations:', error);
    }
}

function displayConversations(conversations) {
    const conversationsList = document.getElementById('conversations-list');
    if (!conversationsList) return;

    conversationsList.innerHTML = '';

    if (!conversations || conversations.length === 0) {
        conversationsList.innerHTML = '<p class="no-conversations">No tienes conversaciones aún</p>';
        return;
    }

    conversations.forEach(conversation => {
        const conversationDiv = document.createElement('div');
        conversationDiv.className = 'conversation-item';
        conversationDiv.onclick = () => loadConversation(conversation.id);
        
        conversationDiv.innerHTML = `
            <img src="${conversation.other_user_photo || 'https://via.placeholder.com/50'}" alt="Avatar" class="conversation-avatar">
            <div class="conversation-info">
                <div class="conversation-name">${conversation.other_user_name}</div>
                <div class="conversation-preview">${conversation.last_message || 'Sin mensajes'}</div>
            </div>
            <div class="conversation-time">${conversation.last_message_time ? formatDate(conversation.last_message_time) : ''}</div>
        `;
        
        conversationsList.appendChild(conversationDiv);
    });
}

async function loadConversation(conversationId) {
    try {
        const conversation = await apiCall(`/conversations/${conversationId}`);
        const messages = await apiCall(`/conversations/${conversationId}/messages`);
        
        currentConversation = conversation;
        displayChat(conversation, messages);
        
        // Join the conversation room for real-time updates
        if (socket) {
            socket.emit('join_conversation', conversationId);
        }
        
        // Mark conversation as active
        document.querySelectorAll('.conversation-item').forEach(item => {
            item.classList.remove('active');
        });
        
        const activeItem = document.querySelector(`[onclick="loadConversation(${conversationId})"]`);
        if (activeItem) {
            activeItem.classList.add('active');
        }
        
    } catch (error) {
        console.error('Error loading conversation:', error);
        showToast('Error al cargar conversación', 'error');
    }
}

function displayChat(conversation, messages) {
    const chatPlaceholder = document.getElementById('chat-placeholder');
    const activeChat = document.getElementById('active-chat');
    const chatUserName = document.getElementById('chat-user-name');
    const chatUserAvatar = document.getElementById('chat-user-avatar');
    const chatMessages = document.getElementById('chat-messages');
    
    if (chatPlaceholder) chatPlaceholder.classList.add('hidden');
    if (activeChat) activeChat.classList.remove('hidden');
    
    if (chatUserName) chatUserName.textContent = conversation.other_user_name;
    if (chatUserAvatar) chatUserAvatar.src = conversation.other_user_photo || 'https://via.placeholder.com/40';
    
    displayMessages(messages);
}

function displayMessages(messages) {
    const chatMessages = document.getElementById('chat-messages');
    if (!chatMessages) return;
    
    chatMessages.innerHTML = '';
    
    messages.forEach(message => {
        const messageDiv = createMessageElement(message);
        chatMessages.appendChild(messageDiv);
    });
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function createMessageElement(message) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${message.sender_id == currentUser.id ? 'own' : ''}`;
    
    messageDiv.innerHTML = `
        <img src="${message.sender_photo || 'https://via.placeholder.com/32'}" alt="Avatar" class="message-avatar">
        <div class="message-content">
            <p class="message-text">${message.content}</p>
            <div class="message-time">${formatTime(message.sent_at)}</div>
        </div>
    `;
    
    return messageDiv;
}

function sendMessage() {
    const chatInput = document.getElementById('chat-input');
    if (!chatInput || !currentConversation || !socket) return;
    
    const content = chatInput.value.trim();
    if (!content) return;
    
    const messageData = {
        conversationId: currentConversation.id,
        senderId: currentUser.id,
        content: content
    };
    
    socket.emit('send_message', messageData);
    chatInput.value = '';
}

function displayNewMessage(message) {
    const chatMessages = document.getElementById('chat-messages');
    if (!chatMessages) return;
    
    const messageElement = createMessageElement(message);
    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function closeChat() {
    const chatPlaceholder = document.getElementById('chat-placeholder');
    const activeChat = document.getElementById('active-chat');
    
    if (activeChat) activeChat.classList.add('hidden');
    if (chatPlaceholder) chatPlaceholder.classList.remove('hidden');
    
    currentConversation = null;
    
    // Remove active state from conversations
    document.querySelectorAll('.conversation-item').forEach(item => {
        item.classList.remove('active');
    });
}

// Notifications functions
async function loadNotifications() {
    try {
        const notifications = await apiCall('/notifications');
        displayNotifications(notifications);
        updateNotificationBadges();
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

function displayNotifications(notifications) {
    const notificationsList = document.getElementById('notifications-list');
    if (!notificationsList) return;
    
    notificationsList.innerHTML = '';
    
    if (!notifications || notifications.length === 0) {
        notificationsList.innerHTML = '<p>No tienes notificaciones</p>';
        return;
    }
    
    notifications.forEach(notification => {
        const notificationDiv = document.createElement('div');
        notificationDiv.className = `notification-item ${!notification.leida ? 'unread' : ''}`;
        
        const iconClass = notification.tipo === 'application' ? 'fas fa-user-plus' : 'fas fa-handshake';
        const iconType = notification.tipo === 'application' ? 'application' : 'contract';
        
        notificationDiv.innerHTML = `
            <div class="notification-icon ${iconType}">
                <i class="${iconClass}"></i>
            </div>
            <div class="notification-content">
                <div class="notification-title">
                    ${notification.tipo === 'application' ? 'Nueva Postulación' : 'Servicio Contratado'}
                </div>
                <div class="notification-message">
                    ${notification.tipo === 'application' 
                        ? `${notification.postulante_nombre} se postuló a "${notification.titulo}"`
                        : `${notification.empleador_nombre} contrató tu servicio "${notification.titulo}"`
                    }
                </div>
                <div class="notification-time">${formatDate(notification.fecha)}</div>
            </div>
        `;
        
        notificationsList.appendChild(notificationDiv);
    });
}

function updateNotificationBadges() {
    // This would typically count unread notifications
    // For now, we'll just hide the badges
    const messagesBadge = document.getElementById('messages-badge');
    const notificationsBadge = document.getElementById('notifications-badge');
    
    if (messagesBadge) messagesBadge.style.display = 'none';
    if (notificationsBadge) notificationsBadge.style.display = 'none';
}

// History tab switching
function switchHistoryTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.history-tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-history-tab="${tabName}"]`).classList.add('active');
    
    // Update tab content
    document.querySelectorAll('.history-tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(`${tabName}-history`).classList.add('active');
    
    // Load tab-specific data
    if (tabName === 'applications') {
        loadApplicationsHistory();
    } else if (tabName === 'contracts') {
        loadContractsHistory();
    }
}

async function loadApplicationsHistory() {
    try {
        const applications = await apiCall('/history/my-applications');
        displayApplicationsHistory(applications);
    } catch (error) {
        console.error('Error loading applications history:', error);
    }
}

async function loadContractsHistory() {
    try {
        const contracts = await apiCall('/contracts/my-contracts');
        displayContractsHistory(contracts);
    } catch (error) {
        console.error('Error loading contracts history:', error);
    }
}

function displayApplicationsHistory(applications) {
    const applicationsList = document.getElementById('applications-list');
    if (!applicationsList) return;
    
    applicationsList.innerHTML = '';
    
    if (!applications || applications.length === 0) {
        applicationsList.innerHTML = '<p>No tienes postulaciones</p>';
        return;
    }
    
    applications.forEach(app => {
        const appDiv = document.createElement('div');
        appDiv.className = 'history-item';
        appDiv.innerHTML = `
            <div class="history-icon">
                <i class="fas fa-briefcase"></i>
            </div>
            <div class="history-content">
                <h4>${app.titulo}</h4>
                <p>Estado: ${app.estado || 'Pendiente'}</p>
                <p>Tipo: ${app.tipo_contrato || 'No especificado'}</p>
            </div>
            <div class="history-date">
                ${formatDate(app.fecha_postulacion)}
            </div>
        `;
        applicationsList.appendChild(appDiv);
    });
}

function displayContractsHistory(contracts) {
    const contractsList = document.getElementById('contracts-list');
    if (!contractsList) return;
    
    contractsList.innerHTML = '';
    
    if (!contracts || contracts.length === 0) {
        contractsList.innerHTML = '<p>No tienes contratos</p>';
        return;
    }
    
    contracts.forEach(contract => {
        const contractDiv = document.createElement('div');
        contractDiv.className = 'contract-item';
        
        const otherUserName = contract.mi_rol === 'worker' ? contract.empleador_nombre : contract.trabajador_nombre;
        const otherUserPhoto = contract.mi_rol === 'worker' ? contract.empleador_foto : contract.trabajador_foto;
        
        contractDiv.innerHTML = `
            <img src="${otherUserPhoto || 'https://via.placeholder.com/50'}" alt="Avatar" class="conversation-avatar">
            <div class="contract-info">
                <h4>${contract.titulo}</h4>
                <p>Con: ${otherUserName}</p>
                <p>Rol: ${contract.mi_rol === 'worker' ? 'Trabajador' : 'Empleador'}</p>
                <span class="contract-status ${contract.estado}">${contract.estado}</span>
            </div>
            <div class="contract-date">
                ${formatDate(contract.fecha_contratacion)}
            </div>
        `;
        
        contractsList.appendChild(contractDiv);
    });
}

function formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Close toast notification
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('toast-close')) {
        elements.toast?.classList.remove('show');
    }
});

// Add Socket.IO script
if (!document.querySelector('script[src*="socket.io"]')) {
    const script = document.createElement('script');
    script.src = '/socket.io/socket.io.js';
    document.head.appendChild(script);
}

// Handle window resize for responsive design
window.addEventListener('resize', () => {
    // Close dropdown on resize
    elements.dropdownMenu?.classList.remove('show');
});

// Initialize Socket.IO when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Check if user is logged in
    const token = localStorage.getItem('token');
    if (token) {
        // Initialize socket connection for logged in users
        setTimeout(() => {
            if (typeof io !== 'undefined') {
                initializeSocket();
            }
        }, 100);
    }
});
