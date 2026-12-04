from django.urls import re_path

from tourism.views import dispatch


urlpatterns = [re_path(r"^.*$", dispatch)]
