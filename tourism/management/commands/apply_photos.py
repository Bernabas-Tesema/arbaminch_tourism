import json

from django.conf import settings
from django.core.management.base import BaseCommand

import secrets

from tourism.services import delete_doc, doc_namespace, get_doc, now, put_doc


DESTINATIONS = {
    "nech-sar-national-park": ["nechsar-3", "nechsar-1", "nechsar-2", "nechsar-kudu"],
    "lake-chamo": ["chamo-pelicans", "chamo-hippo", "chamo-3", "chamo-1", "chamo-5"],
    "lake-abaya": ["abaya-1", "abaya-sunrise", "abaya-2", "abaya-shore"],
    "dorze-village": ["dorze-hut-5", "dorze-huts", "dorze-spinning", "dorze-land-1", "dorze-inside"],
    "crocodile-market": ["croc-1", "croc-2", "chamo-hippo-2"],
    "arba-minch-viewpoints": ["chamo-panorama", "city-hillside", "city-view"],
}
CULTURE = {
    "gamo-heritage": "dorze-land-2",
    "dorze-life": "dorze-hut-3",
    "weaving": "dorze-weavings",
    "houses": "dorze-house",
    "coffee-ceremony": "coffee-1",
    "festivals": "meskel-1",
    "crafts": "city-rural",
}
EXPERIENCES = {
    "wildlife-safari": "nechsar-3",
    "boat-tours": "chamo-3",
    "cultural-tourism": "dorze-hut-4",
    "mountain-nature": "dorze-land-3",
    "photography": "abaya-1",
    "food-experiences": "coffee-2",
    "community-tourism": "city-street",
    "birdwatching": "chamo-pelicans-2",
}
EVENTS = {"Meskel (Finding of the True Cross)": "meskel-2"}
GALLERY = [
    ["chamo-panorama", "Lake Chamo from above Arba Minch", "Lakes & landscapes", "wide"],
    ["hero-abaya", "Lake Abaya seen from Arba Minch", "Lakes & landscapes", "square"],
    ["abaya-sunrise", "Sunrise over Lake Abaya", "Lakes & landscapes", "square"],
    ["nechsar-1", "Grant's gazelle in Nech Sar National Park", "Wildlife", "square"],
    ["nechsar-3", "Zebras on the Nech Sar plains", "Wildlife", "wide"],
    ["nechsar-kudu", "Greater kudu in Nech Sar National Park", "Wildlife", "tall"],
    ["chamo-hippo-2", "Hippopotamus in Lake Chamo", "Wildlife", "square"],
    ["croc-2", "Nile crocodile on the shore of Lake Chamo", "Wildlife", "wide"],
    ["chamo-pelicans", "Pelicans on Lake Chamo", "Wildlife", "square"],
    ["dorze-land-1", "Dorze highland landscape", "Mountains", "wide"],
    ["dorze-land-3", "Terraces and enset gardens in the Gamo highlands", "Mountains", "square"],
    ["dorze-house", "A traditional Dorze house", "Traditional houses", "tall"],
    ["dorze-hut-4", "Bamboo-woven Dorze hut", "Traditional houses", "square"],
    ["dorze-weavings", "Dorze cotton weavings", "Cultural clothing", "wide"],
    ["dorze-spinning", "Spinning cotton by hand in Dorze", "Community life", "square"],
    ["meskel-1", "Demera bonfire at Meskel", "Festivals", "square"],
    ["coffee-2", "Ethiopian coffee ceremony", "Traditional food", "wide"],
    ["city-street", "Main street in Arba Minch", "Community life", "wide"],
    ["abaya-shore", "On the shore of Lake Abaya", "Lakes & landscapes", "square"],
]


def _credits():
    path = settings.BASE_DIR / "data-photos" / "photo-credits.json"
    if not path.is_file():
        return {}
    with path.open(encoding="utf-8") as credits_file:
        return json.load(credits_file)


def _image_url(key):
    return "/uploads/wm-{}.jpg".format(key)


def _valid(key, credits):
    return key in credits and (settings.UPLOAD_DIR / "wm-{}.jpg".format(key)).is_file()


def _credit_line(credit):
    return "Photo: {} · {} · Wikimedia Commons".format(credit.get("author") or "Unknown", credit["license"])


def _set_image(collection, record, key, credits, credit_field="photoCredit"):
    if not _valid(key, credits) or record.get("image"):
        return 0
    record["image"] = _image_url(key)
    record[credit_field] = _credit_line(credits[key])
    record["updatedAt"] = now()
    put_doc("c:" + collection, record["id"], record)
    return 1


class Command(BaseCommand):
    help = "Fill empty photo fields with the bundled licensed photographs."

    def handle(self, *args, **options):
        credits = _credits()
        changed = 0

        for record in doc_namespace("c:destinations"):
            keys = [key for key in DESTINATIONS.get(record.get("slug"), []) if _valid(key, credits)]
            if not keys:
                continue
            changed += _set_image("destinations", record, keys[0], credits)
            if not record.get("photos") and len(keys) > 1:
                record["photos"] = [_image_url(key) for key in keys[1:]]
                record["updatedAt"] = now()
                put_doc("c:destinations", record["id"], record)

        for collection, mapping in (("culture", CULTURE), ("experiences", EXPERIENCES)):
            for record in doc_namespace("c:" + collection):
                key = mapping.get(record.get("slug"))
                if key:
                    changed += _set_image(collection, record, key, credits)

        for record in doc_namespace("c:events"):
            key = EVENTS.get((record.get("title") or {}).get("en"))
            if key:
                changed += _set_image("events", record, key, credits)

        gallery = doc_namespace("c:gallery")
        if gallery and all(not row.get("image") for row in gallery) and any(_valid(row[0], credits) for row in GALLERY):
            for record in gallery:
                delete_doc("c:gallery", record["id"])
            for index, (key, caption, category, shape) in enumerate(
                (row for row in GALLERY if _valid(row[0], credits)), 1
            ):
                record_id = secrets.token_urlsafe(9)
                put_doc(
                    "c:gallery",
                    record_id,
                    {
                        "id": record_id,
                        "createdAt": now(),
                        "updatedAt": now(),
                        "caption": {"en": caption, "am": ""},
                        "category": category,
                        "shape": shape,
                        "mediaType": "photo",
                        "image": _image_url(key),
                        "credit": _credit_line(credits[key]),
                        "order": index,
                        "status": "published",
                        "createdBy": "seed",
                        "updatedBy": "seed",
                    },
                )
                changed += 1

        home = get_doc("s", "homepage")
        if home and not home.get("heroImage") and _valid("hero-abaya", credits):
            home["heroImage"] = _image_url("hero-abaya")
            home["heroCredit"] = _credit_line(credits["hero-abaya"])
            home["updatedAt"] = now()
            put_doc("s", "homepage", home)
            changed += 1

        self.stdout.write(self.style.SUCCESS("Applied {} photo assignment(s).".format(changed)))
