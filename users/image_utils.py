import os
from PIL import Image, ImageOps
from io import BytesIO
from django.core.files.base import ContentFile

# Navy Blue Background Color: #002060 -> RGB (0, 32, 96)
NAVY_BLUE_RGB = (0, 32, 96)

_REMBG_SESSION = None

def get_rembg_session():
    """
    Get or initialize a cached rembg session using u2net_human_seg (AI human portrait segmentation model).
    Fallback to u2netp if u2net_human_seg is unavailable.
    """
    global _REMBG_SESSION
    if _REMBG_SESSION is None:
        try:
            import rembg
            # Use u2net_human_seg specifically designed for human portrait background removal
            _REMBG_SESSION = rembg.new_session("u2net_human_seg")
        except Exception as e:
            try:
                import rembg
                _REMBG_SESSION = rembg.new_session("u2netp")
            except Exception as e2:
                print(f"rembg session init warning: {e2}")
                _REMBG_SESSION = None
    return _REMBG_SESSION


def is_already_navy_blue_processed(img):
    """
    Checks if an image has already been processed with solid Navy Blue background (#002060).
    Prevents destructive re-processing of already processed photos.
    """
    try:
        w, h = img.size
        img_rgb = img.convert("RGB")
        corners = [
            img_rgb.getpixel((0, 0)),
            img_rgb.getpixel((w - 1, 0)),
            img_rgb.getpixel((0, h - 1)),
            img_rgb.getpixel((w - 1, h - 1))
        ]
        return all(
            abs(c[0] - NAVY_BLUE_RGB[0]) <= 25 and
            abs(c[1] - NAVY_BLUE_RGB[1]) <= 25 and
            abs(c[2] - NAVY_BLUE_RGB[2]) <= 25
            for c in corners
        )
    except Exception:
        return False


def remove_background_and_apply_navy_blue(img):
    """
    1. Orient image correctly using EXIF metadata.
    2. Remove original room/camera background using AI human portrait model.
    3. Create solid Navy-Blue (#002060) background canvas.
    4. Paste human cutout ON TOP of Navy-Blue background (so Navy-Blue is strictly BEHIND the person).
    """
    session = get_rembg_session()
    if session:
        try:
            from rembg import remove

            # 1. Correct image rotation from mobile camera EXIF metadata
            img_oriented = ImageOps.exif_transpose(img)
            img_rgba = img_oriented.convert("RGBA")

            # 2. AI Neural Network Background Removal -> returns transparent RGBA cutout
            no_bg = remove(img_rgba, session=session)

            # 3. Create solid Navy-Blue background canvas
            w, h = no_bg.size
            bg = Image.new("RGB", (w, h), NAVY_BLUE_RGB)

            # 4. Extract subject RGB and alpha transparency mask
            r, g, b, alpha = no_bg.split()
            subject_rgb = Image.merge("RGB", (r, g, b))

            # 5. Paste human subject ON TOP of Navy Blue canvas using alpha mask
            bg.paste(subject_rgb, (0, 0), mask=alpha)
            return bg
        except Exception as e:
            print(f"rembg AI background removal warning: {e}")

    # Clean fallback if AI is unavailable
    return _fallback_navy_blue_background(img)


def remove_background_and_apply_sky_blue(img):
    """Alias for backwards compatibility."""
    return remove_background_and_apply_navy_blue(img)


def _fallback_navy_blue_background(img):
    """
    Clean fallback: Handles transparent images over Navy Blue canvas or converts RGB.
    Never corrupts image pixels with naive color distance loops.
    """
    img_oriented = ImageOps.exif_transpose(img)
    if img_oriented.mode in ("RGBA", "LA") or (img_oriented.mode == "P" and "transparency" in img_oriented.info):
        img_rgba = img_oriented.convert("RGBA")
        bg = Image.new("RGBA", img_rgba.size, NAVY_BLUE_RGB + (255,))
        combined = Image.alpha_composite(bg, img_rgba)
        return combined.convert("RGB")
    else:
        return img_oriented.convert("RGB")


def process_profile_photo(image_field, size=(400, 400), quality=75, apply_sky_blue=True):
    """
    Processes user profile photos:
    1. Skips if already processed.
    2. Removes background & replaces with Navy Blue (#002060).
    3. Resizes to standard profile dimensions (max 400x400).
    4. Highly compresses image down to ~15KB-30KB file size.
    """
    if not image_field:
        return

    try:
        image_field.seek(0)
        img = Image.open(image_field)

        # Skip if already processed into Navy Blue to avoid destructive re-processing
        if is_already_navy_blue_processed(img):
            return

        # Apply background removal + navy blue background
        if apply_sky_blue:
            img = remove_background_and_apply_navy_blue(img)
        elif img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

        # Resize with high quality Lanczos filter to max 400x400
        img.thumbnail(size, Image.Resampling.LANCZOS)

        # Save compressed image to buffer
        temp_handle = BytesIO()
        img.save(temp_handle, format='JPEG', quality=quality, optimize=True, progressive=True)
        temp_handle.seek(0)

        # Update field with compressed JPEG
        filename = os.path.basename(image_field.name)
        base_name, _ = os.path.splitext(filename)
        new_filename = f"{base_name}.jpg"

        image_field.save(new_filename, ContentFile(temp_handle.read()), save=False)

    except Exception as e:
        print(f"Error processing profile photo: {e}")


def resize_image(image_field, size=(400, 400), quality=75):
    """
    Legacy wrapper function for backwards compatibility.
    Processes and compresses image with navy blue background.
    """
    process_profile_photo(image_field, size=size, quality=quality, apply_sky_blue=True)


def create_thumbnail(image_field, size=(150, 150)):
    """
    Creates a tiny thumbnail (150x150) highly compressed (~5KB).
    """
    if not image_field:
        return None

    try:
        image_field.seek(0)
        img = Image.open(image_field)

        # Ensure RGB mode
        if img.mode in ("RGBA", "P", "LA"):
            bg = Image.new("RGB", img.size, NAVY_BLUE_RGB)
            if img.mode in ("RGBA", "LA"):
                bg.paste(img, mask=img.split()[-1])
                img = bg
            else:
                img = img.convert("RGB")

        img.thumbnail(size, Image.Resampling.LANCZOS)

        temp_handle = BytesIO()
        img.save(temp_handle, format='JPEG', quality=70, optimize=True)
        temp_handle.seek(0)

        return ContentFile(temp_handle.read())
    except Exception as e:
        print(f"Error creating thumbnail: {e}")
        return None
