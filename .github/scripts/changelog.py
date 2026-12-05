# Writes CHANGELOG.md from the header comment of engine.js, which stays the single source.
import re
header = open('engine.js', encoding='utf-8').read().split('*/', 1)[0]
out, on = ['# Changelog', '', 'All released changes to RTCEngine, newest first.'], False
for line in header.splitlines():
    line = re.sub(r'^ \*\s?', '', line)
    m = re.match(r'(v\d+\.\d+\.\d+):\s*(.*)', line)
    if m:
        out += ['', f'## {m[1]}', '', m[2]]
        on = True
    elif on and line.startswith(' '):
        out[-1] += ' ' + line.strip()
    else:
        on = False
# keep names such as __ping and <...> literal in Markdown
out = [re.sub(r'(?<![\w`])(__\w+(?:__)?|send\(JSON\.stringify\(x\)\))', r'`\1`', l) for l in out]
open('CHANGELOG.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
