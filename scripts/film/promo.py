# Cuts a 15 s promo from the recorded tour (src.mp4) + voice-over (vo-tight.wav).
# Captions are rendered to transparent PNGs by caps.cjs (this ffmpeg has no drawtext).
# usage: python3 scripts/film/promo.py <dir with src.mp4 and vo-tight.wav> <out.mp4>
import json, os, subprocess, sys
D, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))

# (source second, length, caption, small line)
SHOTS = [
    (29.0, 1.8, 'THE AURORA', 'NEW YORK'),
    (32.6, 2.0, 'Twenty-seven floors', 'ABOVE MANHATTAN'),
    (40.0, 1.8, 'Walk every corridor', ''),
    (300.0, 1.5, '', ''),
    (83.0, 0.9, 'Step into every room', 'IN 360°'),
    (159.0, 0.8, '', ''),
    (233.0, 1.5, 'Infinity pool', 'FLOOR 26'),
    (259.0, 1.3, 'Rooftop bar', 'FLOOR 27'),
]
END = (180.0, 4.0)  # terrace under the logo card
CROP = 'crop=1632:918:144:81,scale=1920:1080:flags=lanczos,setsar=1'
SRC = os.path.join(D, 'src.mp4')

caps = []
def card(cap, sub, big=False):
    f = os.path.join(D, f'cap{len(caps)}.png'); caps.append([f, cap, sub, big]); return f

inp, fc, labels, over = [], [], [], []
for i, (ss, d, cap, sub) in enumerate(SHOTS):
    inp += ['-ss', str(ss), '-t', str(d), '-i', SRC]
    fc.append(f'[{i}:v]{CROP},eq=contrast=1.05:saturation=1.06,vignette=PI/5,fps=30,trim=duration={d},setpts=PTS-STARTPTS[r{i}]')
    if cap: over.append((i, card(cap, sub), d))
    else: fc.append(f'[r{i}]null[v{i}]')
    labels.append(f'[v{i}]')
n = len(SHOTS)
ss, d = END
inp += ['-ss', str(ss), '-t', str(d + 0.5), '-i', SRC]
fc.append(f"[{n}:v]{CROP},eq=brightness=-0.08:saturation=0.9,vignette=PI/4,fps=30,"
          f"zoompan=z='1+0.0009*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1920x1080:fps=30,"
          f"trim=duration={d + 0.4},setpts=PTS-STARTPTS[e0]")
A = n + 1
inp += ['-i', os.path.join(D, 'vo-tight.wav')]
k = A + 1
for i, f, dur in over:
    inp += ['-loop', '1', '-t', str(dur), '-i', f]
    fc.append(f'[{k}:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1,fade=t=out:st={dur - 0.22:.2f}:d=0.22:alpha=1[c{i}];'
              f'[r{i}][c{i}]overlay=0:0:shortest=1[v{i}]')
    k += 1
inp += ['-loop', '1', '-t', str(d + 0.4), '-i', card('THE AURORA', 'YOUR STAY BEGINS HERE', True)]
fc.append(f'[{k}:v]format=rgba,fade=t=in:st=0.9:d=0.7:alpha=1[ce];[e0][ce]overlay=0:0:shortest=1,fade=t=out:st={d - 0.2}:d=0.6,fps=30,settb=1/30[vend]')
total = sum(s[1] for s in SHOTS)
fc.append(''.join(labels) + f'concat=n={n}:v=1:a=0,fps=30,settb=1/30[body]')
fc.append(f'[body][vend]xfade=transition=fade:duration=0.4:offset={total - 0.4:.2f}[vid]')
fc.append(f'[{A}:a]adelay=120|120,apad,atrim=duration={total + d},afade=t=out:st={total + d - 0.5:.2f}:d=0.5[aud]')

subprocess.run(['node', os.path.join(HERE, 'caps.cjs'), json.dumps(caps)], check=True)
cmd = ['ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(fc), '-map', '[vid]', '-map', '[aud]',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
       '-movflags', '+faststart', '-t', f'{total + d - 0.4:.2f}', OUT]
subprocess.run(cmd, check=True)
print('done', OUT, round(total + d - 0.4, 2), 's')
