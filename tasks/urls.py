from django.urls import path
from . import views

urlpatterns = [
    # Authentication
    path('register/', views.register_user, name='register'),
    path('login/', views.login_user, name='login'),
    path('logout/', views.logout_user, name='logout'),
    path('auth/', views.check_auth, name='check_auth'),

    # Projects
    path('projects/create/', views.create_project, name='create_project'),
    path('projects/', views.get_projects, name='get_projects'),
    path(
        'projects/<int:project_id>/update/',
        views.update_project,
        name='update_project'
    ),
    path(
        'projects/<int:project_id>/delete/',
        views.delete_project,
        name='delete_project'
    ),
    path(
        'projects/<int:project_id>/tasks/',
        views.get_tasks,
        name='get_tasks'
    ),
    path(
        'projects/<int:project_id>/members/add/',
        views.add_project_member,
        name='add_project_member'
    ),
    path(
        'projects/<int:project_id>/members/',
        views.get_project_members,
        name='get_project_members'
    ),

    # Tasks
    path('tasks/create/', views.create_task, name='create_task'),
    path(
        'tasks/<int:task_id>/update/',
        views.update_task,
        name='update_task'
    ),
    path(
        'tasks/<int:task_id>/delete/',
        views.delete_task,
        name='delete_task'
    ),
    path('tasks/<int:task_id>/assign/', views.assign_task, name='assign_task'),
    path('tasks/<int:task_id>/status/', views.update_task_status, name='update_task_status'),

    # Comments
    path('tasks/<int:task_id>/comments/', views.add_comment, name='add_comment'),
    path('tasks/<int:task_id>/comments/list/', views.get_comments, name='get_comments'),
]