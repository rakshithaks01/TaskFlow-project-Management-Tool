console.log("TASKFLOW NEW SCRIPT LOADED");
const API_BASES = [
    "http://127.0.0.1:8000/api/",
    "http://localhost:8000/api/"
];

let selectedProjectId = null;

// API REQUEST FUNCTION
async function apiRequest(endpoint, method = "GET", data = null) {
    const options = {
        method: method,
        mode: "cors",
        cache: "no-store",
        credentials: "include",
        headers: {
            "Accept": "application/json",
            "Content-Type": "application/json"
        }
    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    let response = null;
    let lastError = null;

    for (const baseUrl of API_BASES) {
        try {
            response = await fetch(baseUrl + endpoint, options);
            break;
        } catch (error) {
            lastError = error;
        }
    }

    if (!response) {
        throw new Error(
            "Failed to reach the Django API. Tried " +
            API_BASES.join(" and ") +
            ". " +
            (lastError instanceof Error ? lastError.message : "Failed to fetch")
        );
    }

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("Invalid server response.");
    }

    if (!response.ok) {
        throw new Error(result.error || "Request failed.");
    }

    return result;
}

// SHOW REGISTER
function showRegister() {
    console.trace("SHOW REGISTER CALLED");

    document.getElementById("register-form").classList.remove("hidden");

    document.getElementById("login-form").classList.add("hidden");

    document.getElementById("auth-message").innerText = "";
}
// SHOW LOGIN
function showLogin() {
    document.getElementById("login-form").classList.remove("hidden");
    document.getElementById("register-form").classList.add("hidden");
    document.getElementById("auth-message").innerText = "";
}

function showDashboard() {
    document.getElementById("auth-section").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");
    document.getElementById("auth-message").innerText = "";
}

// REGISTER USER
async function registerUser() {
    const username = document.getElementById("reg-username").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;

    const message = document.getElementById("auth-message");

    if (!username || !email || !password) {
        message.innerText = "Please fill in all fields.";
        return;
    }

    try {
        const result = await apiRequest("register/", "POST", {
            username: username,
            email: email,
            password: password
        });

        message.innerText = result.message || "Registration successful. Please login.";

        showLogin();

    } catch (error) {
        message.innerText = error.message;
    }
}

// LOGIN USER
async function loginUser() {
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;

    const message = document.getElementById("auth-message");

    if (!username || !password) {
        message.innerText = "Please enter username and password.";
        return;
    }

    try {
        const result = await apiRequest("login/", "POST", {
            username: username,
            password: password
        });

        if (!result.authenticated) {
            throw new Error("Login response was not authenticated.");
        }

        message.innerText = "";
        showDashboard();

        await loadProjects();

    } catch (error) {
        message.innerText = error.message;
    }
}

async function restoreAuthState() {
    try {
        const result = await apiRequest("auth/");

        if (!result.authenticated) {
            throw new Error("Not authenticated.");
        }

        showDashboard();
        await loadProjects();
    } catch {
        document.getElementById("dashboard").classList.add("hidden");
        document.getElementById("auth-section").classList.remove("hidden");
        showLogin();
    }
}

restoreAuthState();

// LOGOUT USER
async function logoutUser() {
    try {
        await apiRequest("logout/", "GET");

        selectedProjectId = null;

        document.getElementById("dashboard").classList.add("hidden");
        document.getElementById("auth-section").classList.remove("hidden");

        showLogin();

    } catch (error) {
        alert(error.message);
    }
}

// CREATE PROJECT
async function createProject() {
    const name = document.getElementById("project-name").value.trim();
    const description = document.getElementById("project-description").value.trim();

    if (!name) {
        alert("Enter project name.");
        return;
    }

    try {
        await apiRequest("projects/create/", "POST", {
            name: name,
            description: description
        });

        document.getElementById("project-name").value = "";
        document.getElementById("project-description").value = "";

        alert("Project created successfully!");

        await loadProjects();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD PROJECTS
async function loadProjects() {
    const container = document.getElementById("projects-list");

    try {
        const result = await apiRequest("projects/");

        container.innerHTML = "";

        const projects = result.projects || [];

        if (projects.length === 0) {
            container.innerHTML = "<p>No projects yet. Create your first project!</p>";
            return;
        }

        projects.forEach(project => {
            const card = document.createElement("div");
            card.className = "project-card";

            const heading = document.createElement("h3");
            heading.textContent = project.name;

            const description = document.createElement("p");
            description.textContent = project.description || "No description";

            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.textContent = "Open Project";
            openButton.onclick = () => openProject(project.id, project.name);

            card.appendChild(heading);
            card.appendChild(description);
            card.appendChild(openButton);

            if (project.can_edit) {
                const editForm = document.createElement("div");
                editForm.className = "project-edit-form hidden";

                const nameInput = document.createElement("input");
                nameInput.type = "text";
                nameInput.value = project.name;
                nameInput.placeholder = "Project name";

                const descriptionInput = document.createElement("textarea");
                descriptionInput.value = project.description || "";
                descriptionInput.placeholder = "Project description";

                const saveButton = document.createElement("button");
                saveButton.type = "button";
                saveButton.textContent = "Save Changes";
                saveButton.onclick = () => updateProject(
                    project.id,
                    nameInput.value,
                    descriptionInput.value
                );

                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.textContent = "Cancel";
                cancelButton.onclick = () => editForm.classList.add("hidden");

                const editButton = document.createElement("button");
                editButton.type = "button";
                editButton.textContent = "Edit Project";
                editButton.onclick = () => editForm.classList.toggle("hidden");

                editForm.append(nameInput, descriptionInput, saveButton, cancelButton);
                card.append(editButton, editForm);
            }

            if (project.can_delete) {
                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "delete-project-button";
                deleteButton.textContent = "Delete Project";
                deleteButton.onclick = () => deleteProject(
                    project.id,
                    project.name
                );
                card.appendChild(deleteButton);
            }

            container.appendChild(card);
        });

    } catch (error) {
        container.innerHTML = "<p>" + error.message + "</p>";
    }
}

async function updateProject(projectId, name, description) {
    const trimmedName = name.trim();

    if (!trimmedName) {
        alert("Enter a project name.");
        return;
    }

    try {
        const result = await apiRequest(
            "projects/" + projectId + "/update/",
            "POST",
            {
                name: trimmedName,
                description: description.trim()
            }
        );

        if (selectedProjectId === projectId) {
            document.getElementById("selected-project-name").innerText =
                result.project.name;
        }

        await loadProjects();
        alert(result.message);
    } catch (error) {
        alert(error.message);
    }
}

async function deleteProject(projectId, projectName) {
    const confirmed = window.confirm(
        'Delete project "' + projectName +
        '"? This will also delete its tasks and comments.'
    );

    if (!confirmed) {
        return;
    }

    try {
        const result = await apiRequest(
            "projects/" + projectId + "/delete/",
            "POST"
        );

        if (selectedProjectId === projectId) {
            selectedProjectId = null;
            document.getElementById("project-details").classList.add("hidden");
            document.getElementById("tasks-list").innerHTML = "";
        }

        await loadProjects();
        alert(result.message);
    } catch (error) {
        alert(error.message);
    }
}

// OPEN PROJECT
async function openProject(projectId, projectName) {
    selectedProjectId = projectId;

    document.getElementById("selected-project-name").innerText = projectName;
    document.getElementById("project-details").classList.remove("hidden");

    await loadTasks();
}

// CREATE TASK
async function createTask() {
    if (!selectedProjectId) {
        alert("Open a project first.");
        return;
    }

    const title = document.getElementById("task-title").value.trim();
    const description = document.getElementById("task-description").value.trim();
    const priority = document.getElementById("task-priority").value;

    if (!title) {
        alert("Enter task title.");
        return;
    }

    try {
        await apiRequest("tasks/create/", "POST", {
            project_id: selectedProjectId,
            title: title,
            description: description,
            priority: priority
        });

        document.getElementById("task-title").value = "";
        document.getElementById("task-description").value = "";

        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD TASKS
async function loadTasks() {
    const container = document.getElementById("tasks-list");

    try {
        const result = await apiRequest(
            "projects/" + selectedProjectId + "/tasks/"
        );

        container.innerHTML = "";

        const tasks = result.tasks || [];

        if (tasks.length === 0) {
            container.innerHTML = "<p>No tasks available.</p>";
            return;
        }

        tasks.forEach(task => {
            const card = document.createElement("div");
            card.className = "task-card";

            const title = document.createElement("h3");
            title.textContent = task.title;

            const description = document.createElement("p");
            description.textContent = task.description || "No description";

            const status = document.createElement("p");
            status.textContent = "Status: " + task.status;

            const priority = document.createElement("p");
            priority.textContent =
                "Priority: " +
                task.priority.charAt(0).toUpperCase() +
                task.priority.slice(1);

            const statusSelect = document.createElement("select");

            [
                ["todo", "To Do"],
                ["in_progress", "In Progress"],
                ["completed", "Completed"]
            ].forEach(([value, label]) => {
                const option = document.createElement("option");
                option.value = value;
                option.textContent = label;
                statusSelect.appendChild(option);
            });

            statusSelect.value = task.status;

            const updateButton = document.createElement("button");
            updateButton.type = "button";
            updateButton.textContent = "Update Status";
            updateButton.onclick = () => updateTaskStatus(task.id, statusSelect.value);

            const assignInput = document.createElement("input");
            assignInput.placeholder = "Username to assign";

            const assignButton = document.createElement("button");
            assignButton.type = "button";
            assignButton.textContent = "Assign";
            assignButton.onclick = () => assignTask(task.id, assignInput.value);

            const commentInput = document.createElement("input");
            commentInput.placeholder = "Write a comment";

            const commentButton = document.createElement("button");
            commentButton.type = "button";
            commentButton.textContent = "Add Comment";
            commentButton.onclick = () => addComment(task.id, commentInput.value);

            const commentsButton = document.createElement("button");
            commentsButton.type = "button";
            commentsButton.textContent = "View Comments";
            commentsButton.onclick = () => loadComments(task.id);

            const commentsContainer = document.createElement("div");
            commentsContainer.id = "comments-" + task.id;

            card.append(
                title,
                description,
                status,
                priority,
                statusSelect,
                updateButton,
                assignInput,
                assignButton,
                commentInput,
                commentButton,
                commentsButton,
                commentsContainer
            );

            if (task.can_manage) {
                const editForm = document.createElement("div");
                editForm.className = "task-edit-form hidden";

                const titleInput = document.createElement("input");
                titleInput.value = task.title;
                titleInput.placeholder = "Task title";

                const descriptionInput = document.createElement("textarea");
                descriptionInput.value = task.description || "";
                descriptionInput.placeholder = "Task description";

                const prioritySelect = document.createElement("select");
                [
                    ["low", "Low"],
                    ["medium", "Medium"],
                    ["high", "High"]
                ].forEach(([value, label]) => {
                    const option = document.createElement("option");
                    option.value = value;
                    option.textContent = label;
                    prioritySelect.appendChild(option);
                });
                prioritySelect.value = task.priority;

                const saveButton = document.createElement("button");
                saveButton.type = "button";
                saveButton.textContent = "Save Task";
                saveButton.onclick = () => updateTask(
                    task.id,
                    titleInput.value,
                    descriptionInput.value,
                    prioritySelect.value
                );

                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.textContent = "Cancel";
                cancelButton.onclick = () => editForm.classList.add("hidden");

                const editButton = document.createElement("button");
                editButton.type = "button";
                editButton.textContent = "Edit Task";
                editButton.onclick = () => editForm.classList.toggle("hidden");

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "delete-task-button";
                deleteButton.textContent = "Delete Task";
                deleteButton.onclick = () => deleteTask(task.id, task.title);

                editForm.append(
                    titleInput,
                    descriptionInput,
                    prioritySelect,
                    saveButton,
                    cancelButton
                );
                card.append(editButton, deleteButton, editForm);
            }

            container.appendChild(card);
        });

    } catch (error) {
        container.innerHTML = "<p>" + error.message + "</p>";
    }
}

async function updateTask(taskId, title, description, priority) {
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
        alert("Enter a task title.");
        return;
    }

    try {
        const result = await apiRequest(
            "tasks/" + taskId + "/update/",
            "POST",
            {
                title: trimmedTitle,
                description: description.trim(),
                priority: priority
            }
        );

        await loadTasks();
        alert(result.message);
    } catch (error) {
        alert(error.message);
    }
}

async function deleteTask(taskId, taskTitle) {
    const confirmed = window.confirm(
        'Delete task "' + taskTitle +
        '"? This will also delete its comments.'
    );

    if (!confirmed) {
        return;
    }

    try {
        const result = await apiRequest(
            "tasks/" + taskId + "/delete/",
            "POST"
        );

        await loadTasks();
        alert(result.message);
    } catch (error) {
        alert(error.message);
    }
}

// UPDATE TASK STATUS
async function updateTaskStatus(taskId, status) {
    try {
        await apiRequest("tasks/" + taskId + "/status/", "POST", {
            status: status
        });

        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}

// ASSIGN TASK
async function assignTask(taskId, username) {
    if (!username.trim()) {
        alert("Enter a username.");
        return;
    }

    try {
        await apiRequest("tasks/" + taskId + "/assign/", "POST", {
            username: username.trim()
        });

        alert("Task assigned successfully.");

        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}

// ADD PROJECT MEMBER
async function addMember() {
    const username = document.getElementById("member-username").value.trim();

    if (!selectedProjectId || !username) {
        alert("Enter a username.");
        return;
    }

    try {
        await apiRequest(
            "projects/" + selectedProjectId + "/members/add/",
            "POST",
            { username: username }
        );

        document.getElementById("member-username").value = "";

        alert("Member added successfully.");

        await loadMembers();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD PROJECT MEMBERS
async function loadMembers() {
    const container = document.getElementById("members-list");

    try {
        const result = await apiRequest(
            "projects/" + selectedProjectId + "/members/"
        );

        container.innerHTML = "";

        const members = result.members || [];

        if (members.length === 0) {
            container.innerHTML = "<p>No members found.</p>";
            return;
        }

        members.forEach(member => {
            const p = document.createElement("p");
            p.textContent = member.username;
            container.appendChild(p);
        });

    } catch (error) {
        container.innerHTML = "<p>" + error.message + "</p>";
    }
}

// ADD COMMENT
async function addComment(taskId, message) {
    if (!message.trim()) {
        alert("Write a comment first.");
        return;
    }

    try {
        await apiRequest(
            "tasks/" + taskId + "/comments/",
            "POST",
            { message: message.trim() }
        );

        await loadComments(taskId);
        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD COMMENTS
async function loadComments(taskId) {
    const container = document.getElementById("comments-" + taskId);

    try {
        const result = await apiRequest(
            "tasks/" + taskId + "/comments/list/"
        );

        container.innerHTML = "";

        const comments = result.comments || [];

        if (comments.length === 0) {
            container.innerHTML = "<p>No comments yet.</p>";
            return;
        }

        comments.forEach(comment => {
            const p = document.createElement("p");
            p.textContent = comment.author + ": " + comment.message;
            container.appendChild(p);
        });

    } catch (error) {
        container.innerHTML = "<p>" + error.message + "</p>";
    }
}