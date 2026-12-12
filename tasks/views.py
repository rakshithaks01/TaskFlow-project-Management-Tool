from django.http import JsonResponse
from django.contrib.auth.models import User
from django.contrib.auth import authenticate, login, logout
from django.views.decorators.csrf import csrf_exempt
from django.contrib.auth.decorators import login_required
from .models import Project, Task, Comment
import json


@csrf_exempt
def register_user(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({'error': 'Invalid JSON payload'}, status=400)

        username = data.get('username', '').strip()
        email = data.get('email', '').strip()
        password = data.get('password', '')

        if not username or not password:
            return JsonResponse(
                {'error': 'Username and password are required'},
                status=400
            )

        if User.objects.filter(username=username).exists():
            return JsonResponse({'error': 'Username already exists'}, status=400)

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password
        )

        return JsonResponse({
            'message': 'Registration successful',
            'username': user.username
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)


@csrf_exempt
def login_user(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({'error': 'Invalid JSON payload'}, status=400)

        username = data.get('username', '').strip()
        password = data.get('password', '')

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is not None:
            login(request, user)
            return JsonResponse({
                'message': 'Login successful',
                'authenticated': True,
                'username': user.username
            })

        return JsonResponse({'error': 'Invalid username or password'}, status=400)

    return JsonResponse({'error': 'Invalid request'}, status=405)


def check_auth(request):
    if request.user.is_authenticated:
        return JsonResponse({
            'authenticated': True,
            'username': request.user.username
        })

    return JsonResponse({
        'authenticated': False
    })


def logout_user(request):
    if request.method in ('GET', 'POST'):
        logout(request)
        return JsonResponse({
            'message': 'Logout successful',
            'authenticated': False
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)


@csrf_exempt
@login_required
def create_project(request):
    if request.method == 'POST':
        data = json.loads(request.body)

        project = Project.objects.create(
            name=data['name'],
            description=data.get('description', ''),
            created_by=request.user
        )

        project.members.add(request.user)

        return JsonResponse({
            'message': 'Project created successfully',
            'project_id': project.id
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)


@csrf_exempt
@login_required
def create_task(request):
    if request.method == 'POST':
        data = json.loads(request.body)

        priority = data.get('priority', 'medium')
        if priority not in ('low', 'medium', 'high'):
            return JsonResponse({'error': 'Invalid priority'}, status=400)

        try:
            project = Project.objects.get(
                id=data['project_id'],
                members=request.user
            )
        except Project.DoesNotExist:
            return JsonResponse({'error': 'Project not found'}, status=404)

        task = Task.objects.create(
            project=project,
            title=data['title'],
            description=data.get('description', ''),
            priority=data.get('priority', 'medium'),
            created_by=request.user
        )

        return JsonResponse({
            'message': 'Task created successfully',
            'task_id': task.id
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)
@login_required
def get_projects(request):
    projects = Project.objects.filter(members=request.user)

    project_list = []

    for project in projects:
        project_list.append({
            'id': project.id,
            'name': project.name,
            'description': project.description,
            'created_at': project.created_at,
            'can_edit': project.created_by_id == request.user.id,
            'can_delete': project.created_by_id == request.user.id
        })

    return JsonResponse({'projects': project_list})


@csrf_exempt
@login_required
def update_project(request, project_id):
    if request.method not in ('POST', 'PUT'):
        return JsonResponse({'error': 'Invalid request'}, status=405)

    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Invalid JSON payload'}, status=400)

    name = data.get('name', '').strip()
    description = data.get('description', '').strip()

    if not name:
        return JsonResponse({'error': 'Project name is required'}, status=400)

    try:
        project = Project.objects.get(
            id=project_id,
            created_by=request.user
        )
    except Project.DoesNotExist:
        return JsonResponse(
            {'error': 'Project not found or access denied'},
            status=403
        )

    project.name = name
    project.description = description
    project.save(update_fields=['name', 'description'])

    return JsonResponse({
        'message': 'Project updated successfully',
        'project': {
            'id': project.id,
            'name': project.name,
            'description': project.description,
            'can_edit': True
        }
    })


@csrf_exempt
@login_required
def delete_project(request, project_id):
    if request.method not in ('POST', 'DELETE'):
        return JsonResponse({'error': 'Invalid request'}, status=405)

    try:
        project = Project.objects.get(
            id=project_id,
            created_by=request.user
        )
    except Project.DoesNotExist:
        return JsonResponse(
            {'error': 'Project not found or access denied'},
            status=403
        )

    project_name = project.name
    project.delete()

    return JsonResponse({
        'message': 'Project "' + project_name + '" deleted successfully'
    })
@login_required
def get_tasks(request, project_id):
    try:
        project = Project.objects.get(
            id=project_id,
            members=request.user
        )
    except Project.DoesNotExist:
        return JsonResponse({'error': 'Project not found'}, status=404)

    tasks = Task.objects.filter(project=project)

    task_list = []

    for task in tasks:
        task_list.append({
            'id': task.id,
            'title': task.title,
            'description': task.description,
            'status': task.status,
            'priority': task.priority,
            'assigned_to': task.assigned_to.username if task.assigned_to else None,
            'due_date': task.due_date,
            'can_manage': (
                task.created_by_id == request.user.id
                or task.project.created_by_id == request.user.id
            )
        })

    return JsonResponse({'tasks': task_list})
from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.register_user, name='register'),
    path('login/', views.login_user, name='login'),
    path('logout/', views.logout_user, name='logout'),

    path('projects/create/', views.create_project, name='create_project'),
    path('projects/', views.get_projects, name='get_projects'),

    path('tasks/create/', views.create_task, name='create_task'),
]   
@csrf_exempt
@login_required
def assign_task(request, task_id):
    if request.method == 'POST':
        data = json.loads(request.body)

        try:
            task = Task.objects.get(
                id=task_id,
                project__members=request.user
            )
            user = User.objects.get(username=data['username'])

            if not task.project.members.filter(id=user.id).exists():
                return JsonResponse(
                    {'error': 'User is not a project member'},
                    status=400
                )

            task.assigned_to = user
            task.save()

            return JsonResponse({
                'message': 'Task assigned successfully'
            })

        except Task.DoesNotExist:
            return JsonResponse({'error': 'Task not found'}, status=404)

        except User.DoesNotExist:
            return JsonResponse({'error': 'User not found'}, status=404)

    return JsonResponse({'error': 'Invalid request'}, status=405)
@csrf_exempt
@login_required
def update_task_status(request, task_id):
    if request.method == 'POST':
        data = json.loads(request.body)

        try:
            task = Task.objects.get(
                id=task_id,
                project__members=request.user
            )
        except Task.DoesNotExist:
            return JsonResponse({'error': 'Task not found'}, status=404)

        new_status = data.get('status')

        valid_statuses = ['todo', 'in_progress', 'completed']

        if new_status not in valid_statuses:
            return JsonResponse({'error': 'Invalid status'}, status=400)

        task.status = new_status
        task.save()

        return JsonResponse({
            'message': 'Task status updated successfully'
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)


@csrf_exempt
@login_required
def update_task(request, task_id):
    if request.method not in ('POST', 'PUT'):
        return JsonResponse({'error': 'Invalid request'}, status=405)

    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Invalid JSON payload'}, status=400)

    try:
        task = Task.objects.select_related('project').get(
            id=task_id,
            project__members=request.user
        )
    except Task.DoesNotExist:
        return JsonResponse({'error': 'Task not found'}, status=404)

    if (
        task.created_by_id != request.user.id
        and task.project.created_by_id != request.user.id
    ):
        return JsonResponse(
            {'error': 'Only the task creator or project owner can edit this task'},
            status=403
        )

    title = data.get('title', task.title).strip()
    description = data.get('description', task.description).strip()
    priority = data.get('priority', task.priority)

    if not title:
        return JsonResponse({'error': 'Task title is required'}, status=400)

    if priority not in ('low', 'medium', 'high'):
        return JsonResponse({'error': 'Invalid priority'}, status=400)

    task.title = title
    task.description = description
    task.priority = priority
    task.save(update_fields=['title', 'description', 'priority'])

    return JsonResponse({
        'message': 'Task updated successfully',
        'task': {
            'id': task.id,
            'title': task.title,
            'description': task.description,
            'status': task.status,
            'priority': task.priority
        }
    })


@csrf_exempt
@login_required
def delete_task(request, task_id):
    if request.method not in ('POST', 'DELETE'):
        return JsonResponse({'error': 'Invalid request'}, status=405)

    try:
        task = Task.objects.select_related('project').get(
            id=task_id,
            project__members=request.user
        )
    except Task.DoesNotExist:
        return JsonResponse({'error': 'Task not found'}, status=404)

    if (
        task.created_by_id != request.user.id
        and task.project.created_by_id != request.user.id
    ):
        return JsonResponse(
            {'error': 'Only the task creator or project owner can delete this task'},
            status=403
        )

    task_title = task.title
    task.delete()

    return JsonResponse({
        'message': 'Task "' + task_title + '" deleted successfully'
    })
@csrf_exempt
@login_required
def add_comment(request, task_id):
    if request.method == 'POST':
        data = json.loads(request.body)

        try:
            task = Task.objects.get(
                id=task_id,
                project__members=request.user
            )
        except Task.DoesNotExist:
            return JsonResponse({'error': 'Task not found'}, status=404)

        message = data.get('message', '').strip()

        if not message:
            return JsonResponse(
                {'error': 'Comment cannot be empty'},
                status=400
            )

        comment = Comment.objects.create(
            task=task,
            author=request.user,
            message=message
        )

        return JsonResponse({
            'message': 'Comment added successfully',
            'comment_id': comment.id
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)
@login_required
def get_comments(request, task_id):
    try:
        task = Task.objects.get(
            id=task_id,
            project__members=request.user
        )
    except Task.DoesNotExist:
        return JsonResponse({'error': 'Task not found'}, status=404)

    comments = task.comments.all()

    comment_list = []

    for comment in comments:
        comment_list.append({
            'id': comment.id,
            'author': comment.author.username,
            'message': comment.message,
            'created_at': comment.created_at
        })

    return JsonResponse({'comments': comment_list})
@csrf_exempt
@login_required
def add_project_member(request, project_id):
    if request.method == 'POST':
        data = json.loads(request.body)

        try:
            project = Project.objects.get(
                id=project_id,
                created_by=request.user
            )
        except Project.DoesNotExist:
            return JsonResponse(
                {'error': 'Project not found or access denied'},
                status=404
            )

        try:
            user = User.objects.get(username=data['username'])
        except User.DoesNotExist:
            return JsonResponse(
                {'error': 'User not found'},
                status=404
            )

        project.members.add(user)

        return JsonResponse({
            'message': 'Member added successfully'
        })

    return JsonResponse({'error': 'Invalid request'}, status=405)
@login_required
def get_project_members(request, project_id):
    try:
        project = Project.objects.get(
            id=project_id,
            members=request.user
        )
    except Project.DoesNotExist:
        return JsonResponse({'error': 'Project not found'}, status=404)

    members = project.members.all()

    member_list = []

    for member in members:
        member_list.append({
            'id': member.id,
            'username': member.username,
            'email': member.email
        })

    return JsonResponse({'members': member_list})