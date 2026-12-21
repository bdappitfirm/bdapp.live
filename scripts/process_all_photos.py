import os
import sys
import django

# Set up Django environment
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from users.models import User
from users.image_utils import process_profile_photo, create_thumbnail

def process_all_photos():
    """
    Processes all user photos in the database:
    1. Removes original background using AI model.
    2. Adds solid Sky-Blue (#87CEEB) background.
    3. Resizes to 400x400 passport size.
    4. Highly compresses to 15-30 KB per photo.
    """
    users = User.objects.exclude(photo='').exclude(photo=None)
    total = users.count()
    print(f"Starting photo optimization for {total} users...")

    success = 0
    skipped = 0
    errors = 0

    for i, u in enumerate(users, 1):
        try:
            if u.photo and os.path.exists(u.photo.path):
                # Process main photo with sky blue background
                process_profile_photo(u.photo, size=(400, 400), quality=75, apply_sky_blue=True)
                super(User, u).save(update_fields=['photo'])

                # Generate thumbnail
                thumb_content = create_thumbnail(u.photo, size=(150, 150))
                if thumb_content:
                    name = os.path.basename(u.photo.name)
                    u.thumbnail.save(f"thumb_{name}", thumb_content, save=False)
                    super(User, u).save(update_fields=['thumbnail'])

                success += 1
            else:
                skipped += 1
        except Exception as e:
            print(f"Error processing user ID {u.id} ({u.username}): {e}")
            errors += 1

        if i % 100 == 0 or i == total:
            print(f"Progress: {i}/{total} processed. Success: {success}, Skipped: {skipped}, Errors: {errors}")

    print("\nPhoto optimization completed successfully!")
    print(f"Total: {total} | Success: {success} | Skipped: {skipped} | Errors: {errors}")

if __name__ == '__main__':
    process_all_photos()
