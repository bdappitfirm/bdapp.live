from django.test import TestCase, RequestFactory
from django.contrib.auth import get_user_model
from schools.models import School
from users.models import Profile
from users.permissions import IsSchoolMember

User = get_user_model()

class PermissionTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.school1 = School.objects.create(id=999, name="School 1")
        self.school2 = School.objects.create(id=998, name="School 2")
        
        self.user1 = User.objects.create_user(username="user1", password="password")
        p1, _ = Profile.objects.get_or_create(user=self.user1)
        p1.school = self.school1
        p1.role = "admin"
        p1.save()
        self.user1 = User.objects.get(pk=self.user1.pk)

        self.user2 = User.objects.create_user(username="user2", password="password")
        p2, _ = Profile.objects.get_or_create(user=self.user2)
        p2.school = self.school2
        p2.role = "admin"
        p2.save()
        self.user2 = User.objects.get(pk=self.user2.pk)

        self.superuser = User.objects.create_superuser(username="admin", password="password", email="admin@test.com")

    def test_is_school_member_permission(self):
        permission = IsSchoolMember()
        
        # Mutation request for school 1 by user 1 (Allowed)
        request = self.factory.post('/api/academics/students/', {'school': self.school1.id})
        request.user = self.user1
        request.current_school = self.school1
        self.assertTrue(permission.has_permission(request, None))
        
        # Mutation request for school 2 by user 1 (Denied)
        request = self.factory.post('/api/academics/students/', {'school': self.school2.id})
        request.user = self.user1
        request.current_school = self.school2
        self.assertFalse(permission.has_permission(request, None))
        
        # Superuser (Allowed everywhere)
        request = self.factory.get('/api/academics/students/?school=' + str(self.school2.id))
        request.user = self.superuser
        request.current_school = self.school2
        self.assertTrue(permission.has_permission(request, None))
