import os
import shutil
from PIL import Image, ImageDraw

def create_avatar(path):
    size = (300, 300)
    img = Image.new('RGBA', size, (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([10, 10, 290, 290], fill='#e2e8f0', outline='#cbd5e1', width=4)
    draw.ellipse([105, 60, 195, 150], fill='#64748b')
    draw.ellipse([50, 170, 250, 310], fill='#64748b')
    mask = Image.new('L', size, 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.ellipse([10, 10, 290, 290], fill=255)
    final = Image.new('RGBA', size, (255, 255, 255, 0))
    final.paste(img, (0, 0), mask)
    final.save(path, 'PNG')

def create_school_icon(path):
    size = (300, 300)
    img = Image.new('RGBA', size, (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([10, 10, 290, 290], fill='#eff6ff', outline='#bfdbfe', width=4)
    draw.polygon([(150, 65), (70, 120), (230, 120)], fill='#1e40af')
    draw.rectangle([85, 130, 105, 210], fill='#2563eb')
    draw.rectangle([125, 130, 145, 210], fill='#2563eb')
    draw.rectangle([155, 130, 175, 210], fill='#2563eb')
    draw.rectangle([195, 130, 215, 210], fill='#2563eb')
    draw.rectangle([65, 215, 235, 235], fill='#1e40af')
    draw.rectangle([55, 235, 245, 250], fill='#1e3a8a')
    mask = Image.new('L', size, 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.ellipse([10, 10, 290, 290], fill=255)
    final = Image.new('RGBA', size, (255, 255, 255, 0))
    final.paste(img, (0, 0), mask)
    final.save(path, 'PNG')

os.makedirs('static/image', exist_ok=True)
create_avatar('static/image/teacher.png')
create_avatar('static/image/default_avatar.png')
create_school_icon('static/image/default_school.png')

if os.path.exists('HSHSchool/image'):
    shutil.copy('static/image/teacher.png', 'HSHSchool/image/teacher.png')
    shutil.copy('static/image/default_school.png', 'HSHSchool/image/default_school.png')

print("Neutral fallback images created successfully!")

