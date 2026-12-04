from django.db import models


class Document(models.Model):
    namespace = models.CharField(max_length=32)
    key = models.CharField(max_length=160)
    payload = models.JSONField(default=dict)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("namespace", "key"), name="unique_document_namespace_key")
        ]
        indexes = [models.Index(fields=("namespace",))]
