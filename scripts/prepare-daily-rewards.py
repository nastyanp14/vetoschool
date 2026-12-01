"""Prepare only user-supplied art; requires Pillow and ffmpeg. No generated artwork."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageDraw
import argparse
import subprocess
root=Path(__file__).resolve().parents[1]
source=Path('/Users/anastasiia/Desktop')
parser=argparse.ArgumentParser()
parser.add_argument('--video',type=Path,default=Path('/Users/anastasiia/Documents/награда1.mov'))
parser.add_argument('--video-only',action='store_true')
args=parser.parse_args()
out=root/'public/daily-rewards'; out.mkdir(exist_ok=True)
if not args.video_only:
    bg=Image.open(source/'eb7d304a-39f5-4a6a-9e10-a63b91a61fda.png').convert('RGB')
    bg.save(out/'background.webp',quality=93,method=6)
    # Use empty pixels from the supplied background itself to cover the static chest.
    # Feather the plate into the original; preserve the bottom foreground clouds.
    plate=bg.copy(); patch=bg.crop((720,0,1440,724)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    mask=Image.new('L',bg.size,0); ImageDraw.Draw(mask).rectangle((0,0,660,635),fill=255)
    mask=mask.filter(ImageFilter.GaussianBlur(15))
    plate.paste(patch,(0,0)); clean=Image.composite(plate,bg,mask)
    clean.save(out/'background-clean.webp',quality=93,method=6)
    chest=Image.open(source/'ff1baa38-0e4a-4d29-85e7-b7dc4e2c9617.png').convert('RGBA')
    chest.thumbnail((420,240)); chest.save(out/'closed-chest.webp',quality=94,method=6)
else:
    clean=Image.open(out/'background-clean.webp').convert('RGB')
subprocess.run(['ffmpeg','-v','error','-i',str(args.video),'-map','0:v','-an','-vf','format=gbrap,unpremultiply=inplace=1,scale=960:540,format=yuva420p','-c:v','libvpx-vp9','-crf','32','-b:v','0','-auto-alt-ref','0','-y',str(out/'chest-alpha.webm')],check=True)
frames=root/'work/daily-rewards/new-video/processed'; frames.mkdir(parents=True,exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-i',str(args.video),'-vf','format=gbrap,unpremultiply=inplace=1,fps=16,scale=800:450','-y',str(frames/'%03d.png')],check=True)
images=[Image.open(p).convert('RGBA') for p in sorted(frames.glob('*.png'))]
images=[im.resize((640,360)) for im in images[::2]]
images[0].save(out/'chest-safari.webp',save_all=True,append_images=images[1:],duration=80,loop=1,quality=83,method=0,allow_mixed=False)
# QA composites show real alpha against the actual art, not a black viewer background.
preview=clean.convert('RGBA'); frame=images[min(36,len(images)-1)].resize((1062,597))
preview.alpha_composite(frame,(-162,60)); preview.convert('RGB').save(root/'work/daily-rewards/composite.jpg')
print({p.name:p.stat().st_size for p in out.iterdir() if p.stat().st_size})
