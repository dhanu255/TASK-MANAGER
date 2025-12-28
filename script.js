// Task Manager Application
class TaskManager {
    constructor() {
        this.tasks = this.loadTasks();
        this.currentFilter = 'all';
        this.barChart = null;
        this.pieChart = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderTasks();
        this.updateCharts();
        this.checkScheduledNotifications();
        this.setupPenguinAnimation();
    }

    // Load tasks from localStorage
    loadTasks() {
        const saved = localStorage.getItem('tasks');
        return saved ? JSON.parse(saved) : [];
    }

    // Save tasks to localStorage
    saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    // Setup event listeners
    setupEventListeners() {
        const addBtn = document.getElementById('addTaskBtn');
        const taskInput = document.getElementById('taskInput');
        const filterBtns = document.querySelectorAll('.filter-btn');

        addBtn.addEventListener('click', () => this.addTask());
        taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addTask();
        });

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFilter = btn.dataset.filter;
                this.renderTasks();
            });
        });
    }

    // Add new task
    addTask() {
        const taskInput = document.getElementById('taskInput');
        const taskDateTime = document.getElementById('taskDateTime');
        const text = taskInput.value.trim();
        const dateTime = taskDateTime.value;

        if (!text) {
            this.showNotification('Please enter a task!', 'warning');
            return;
        }

        const task = {
            id: Date.now(),
            text: text,
            completed: false,
            createdAt: new Date().toISOString(),
            reminderTime: dateTime || null
        };

        this.tasks.push(task);
        this.saveTasks();
        this.renderTasks();
        this.updateCharts();

        taskInput.value = '';
        taskDateTime.value = '';

        // Schedule notification if reminder time is set
        if (dateTime) {
            this.scheduleNotification(task);
        }

        this.showNotification('Task added successfully! 🎉', 'success');
        this.animatePenguin('celebrate');
    }

    // Toggle task completion
    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            task.completedAt = task.completed ? new Date().toISOString() : null;
            this.saveTasks();
            this.renderTasks();
            this.updateCharts();
            
            if (task.completed) {
                this.showNotification('Great job! Task completed! 🎊', 'success');
                this.animatePenguin('celebrate');
            }
        }
    }

    // Delete task
    deleteTask(id) {
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.saveTasks();
        this.renderTasks();
        this.updateCharts();
        this.showNotification('Task deleted', 'success');
    }

    // Render tasks based on current filter
    renderTasks() {
        const taskList = document.getElementById('taskList');
        let filteredTasks = this.tasks;

        if (this.currentFilter === 'pending') {
            filteredTasks = this.tasks.filter(t => !t.completed);
        } else if (this.currentFilter === 'completed') {
            filteredTasks = this.tasks.filter(t => t.completed);
        }

        if (filteredTasks.length === 0) {
            taskList.innerHTML = `
                <li class="empty-state">
                    <div class="empty-state-icon">📝</div>
                    <p>No tasks found. Add a new task to get started!</p>
                </li>
            `;
            return;
        }

        // Sort: incomplete first, then by creation date
        filteredTasks.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return new Date(b.createdAt) - new Date(a.createdAt);
        });

        taskList.innerHTML = filteredTasks.map(task => {
            const date = new Date(task.createdAt);
            const reminderTime = task.reminderTime ? new Date(task.reminderTime).toLocaleString() : null;
            return `
                <li class="task-item ${task.completed ? 'completed' : ''}">
                    <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} 
                           onchange="taskManager.toggleTask(${task.id})">
                    <div class="task-content">
                        <div class="task-text">${this.escapeHtml(task.text)}</div>
                        <div class="task-time">
                            Created: ${date.toLocaleDateString()} ${date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            ${reminderTime ? `<br>Reminder: ${reminderTime}` : ''}
                        </div>
                    </div>
                    <div class="task-actions">
                        <button class="btn-delete" onclick="taskManager.deleteTask(${task.id})">Delete</button>
                    </div>
                </li>
            `;
        }).join('');
    }

    // Escape HTML to prevent XSS
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Update charts
    updateCharts() {
        this.updateBarChart();
        this.updatePieChart();
    }

    // Update bar chart with monthly data
    updateBarChart() {
        const ctx = document.getElementById('barChart').getContext('2d');
        
        // Calculate monthly averages
        const monthlyData = this.calculateMonthlyData();
        const labels = Object.keys(monthlyData);
        const completedData = labels.map(label => monthlyData[label].completed);
        const totalData = labels.map(label => monthlyData[label].total);

        if (this.barChart) {
            this.barChart.destroy();
        }

        this.barChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Completed Tasks',
                    data: completedData,
                    backgroundColor: 'rgba(80, 200, 120, 0.7)',
                    borderColor: 'rgba(80, 200, 120, 1)',
                    borderWidth: 2
                }, {
                    label: 'Total Tasks',
                    data: totalData,
                    backgroundColor: 'rgba(74, 144, 226, 0.7)',
                    borderColor: 'rgba(74, 144, 226, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                }
            }
        });
    }

    // Update pie chart
    updatePieChart() {
        const ctx = document.getElementById('pieChart').getContext('2d');
        
        const completed = this.tasks.filter(t => t.completed).length;
        const pending = this.tasks.filter(t => !t.completed).length;

        if (this.pieChart) {
            this.pieChart.destroy();
        }

        this.pieChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['Completed', 'Pending'],
                datasets: [{
                    data: [completed, pending],
                    backgroundColor: [
                        'rgba(80, 200, 120, 0.8)',
                        'rgba(255, 107, 107, 0.8)'
                    ],
                    borderColor: [
                        'rgba(80, 200, 120, 1)',
                        'rgba(255, 107, 107, 1)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom'
                    }
                }
            }
        });
    }

    // Calculate monthly data for bar chart
    calculateMonthlyData() {
        const monthlyData = {};
        
        // Get last 6 months
        const months = [];
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthKey = date.toLocaleString('default', { month: 'short', year: 'numeric' });
            months.push(monthKey);
            monthlyData[monthKey] = { completed: 0, total: 0 };
        }

        this.tasks.forEach(task => {
            const taskDate = new Date(task.createdAt);
            const monthKey = taskDate.toLocaleString('default', { month: 'short', year: 'numeric' });
            
            if (monthlyData[monthKey]) {
                monthlyData[monthKey].total++;
                if (task.completed) {
                    monthlyData[monthKey].completed++;
                }
            }
        });

        return monthlyData;
    }

    // Show notification
    showNotification(message, type = 'info') {
        const notificationArea = document.getElementById('notificationArea');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icons = {
            success: '✅',
            warning: '⚠️',
            error: '❌',
            info: 'ℹ️'
        };

        notification.innerHTML = `
            <span class="notification-icon">${icons[type] || icons.info}</span>
            <span>${message}</span>
        `;

        notificationArea.appendChild(notification);

        // Auto remove after 4 seconds
        setTimeout(() => {
            notification.style.animation = 'slideIn 0.3s ease-out reverse';
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    }

    // Schedule notification for task reminder
    scheduleNotification(task) {
        if (!task.reminderTime) return;

        const reminderDate = new Date(task.reminderTime);
        const now = new Date();

        if (reminderDate <= now) {
            this.showNotification(`Reminder: ${task.text}`, 'info');
            return;
        }

        const timeout = reminderDate.getTime() - now.getTime();

        setTimeout(() => {
            // Check if browser supports notifications
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('Task Reminder', {
                    body: task.text,
                    icon: '🐧'
                });
            }
            this.showNotification(`Reminder: ${task.text}`, 'warning');
        }, timeout);
    }

    // Check and trigger scheduled notifications on page load
    checkScheduledNotifications() {
        if ('Notification' in window && Notification.permission !== 'granted') {
            Notification.requestPermission();
        }

        this.tasks.forEach(task => {
            if (task.reminderTime && !task.completed) {
                const reminderDate = new Date(task.reminderTime);
                const now = new Date();
                
                if (reminderDate <= now && reminderDate >= new Date(now.getTime() - 60000)) {
                    // Show notification if reminder time is within the last minute
                    this.showNotification(`Reminder: ${task.text}`, 'warning');
                } else if (reminderDate > now) {
                    this.scheduleNotification(task);
                }
            }
        });
    }

    // Setup penguin animation
    setupPenguinAnimation() {
        const penguin = document.getElementById('penguin');
        
        // Click animation
        penguin.addEventListener('click', () => {
            this.animatePenguin('dance');
        });

        // Random animations
        setInterval(() => {
            if (Math.random() < 0.3) {
                this.animatePenguin('bounce');
            }
        }, 5000);
    }

    // Animate penguin
    animatePenguin(animationType) {
        const penguin = document.getElementById('penguin');
        penguin.classList.remove('celebrate');
        
        if (animationType === 'celebrate') {
            penguin.classList.add('celebrate');
            setTimeout(() => {
                penguin.classList.remove('celebrate');
            }, 600);
        }
    }
}

// Initialize task manager when page loads
let taskManager;
document.addEventListener('DOMContentLoaded', () => {
    taskManager = new TaskManager();
});

// Request notification permission on load
if ('Notification' in window) {
    Notification.requestPermission();
}

