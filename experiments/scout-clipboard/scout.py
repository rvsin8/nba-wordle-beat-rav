"""A local, keyboard-first companion to Beat Rav's Team."""
import argparse
from dataclasses import dataclass, field
from html import escape
from http.cookies import CookieError, SimpleCookie
from pathlib import Path
import re
from secrets import token_urlsafe
from string import Template
from threading import Lock
import time
from urllib.parse import parse_qs
from wsgiref.simple_server import make_server

POSITIONS = ("PG", "SG", "SF", "PF", "C")
LABELS = ("Point guard", "Shooting guard", "Small forward", "Power forward", "Center")
ATTEMPTS = 5
HOME = Path(__file__).resolve().parent

def read_original(path):
    """Collect just the named data literals, failing if the source format drifts."""
    source = path.read_text(encoding="utf-8")
    entry = re.compile(r"\{\s*name:\s*'((?:\\'|[^'\\])*)'\s*,\s*position:\s*'(PG|SG|SF|PF|C)'\s*\}")
    def read(name):
        match = re.search(r"const " + name + r": Player\[\] = \[(.*?)\]", source, re.S)
        if not match:
            raise ValueError(f"Cannot find {name} in the original roster source.")
        raw = re.sub(r"//[^\n]*", "", match.group(1))
        if entry.sub("", raw).replace(",", "").strip():
            raise ValueError(f"Unsupported roster syntax in {name}.")
        return [(p, n.replace("\\'", "'")) for n,p in entry.findall(raw)]
    target, available = read("HIDDEN_TEAM"), read("AVAILABLE_PLAYERS")
    roster = {p: tuple(sorted({n for pos,n in available if pos == p},key=str.casefold)) for p in POSITIONS}
    if tuple(p for p,_ in target) != POSITIONS or any(n not in roster[p] for p,n in target):
        raise ValueError("Target lineup doesn't match the roster and court positions.")
    return roster, tuple(n for _,n in target)

@dataclass
class Game:
    stamp: str = field(default_factory=lambda: token_urlsafe(18))
    attempts: list = field(default_factory=list)
    touched: float = field(default_factory=time.monotonic)

    def won(self, target):
        return bool(self.attempts) and self.attempts[-1] == target

    def finished(self, target):
        return len(self.attempts) >= ATTEMPTS or self.won(target)

def scout(target, guess, old=None):
    return tuple((name == answer, old is not None and name != old[i])
                 for i,(name,answer) in enumerate(zip(guess,target,strict=True)))

def position_notebook(roster, attempts, target):
    """Summarize only the match-by-position feedback already shown to the player."""
    confirmed = {p: set() for p in POSITIONS}
    ruled_out = {p: set() for p in POSITIONS}
    for guess in attempts:
        for p, name, (matched, _) in zip(POSITIONS, guess, scout(target, guess), strict=True):
            (confirmed if matched else ruled_out)[p].add(name)
    return {
        p: (tuple(n for n in roster[p] if n in confirmed[p]),
            tuple(n for n in roster[p] if n not in confirmed[p] and n not in ruled_out[p]),
            tuple(n for n in roster[p] if n in ruled_out[p]))
        for p in POSITIONS
    }


def view(game, roster, target, *, notice="", draft=None):
    sheet = Template((HOME/"sheet.html").read_text(encoding="utf-8"))
    attempts = game.attempts
    last = attempts[-1] if attempts else None
    report=[]
    for j,guess in enumerate(attempts):
        facts = scout(target,guess,attempts[j-1] if j else None)
        cards=[]
        for p,n,(matched,changed) in zip(POSITIONS,guess,facts,strict=True):
            label = "Match" if matched else "Try another"
            edit = "<span class=\"swap\">New pick</span>" if changed else ""
            cards.append(f'<li><span>{p}</span><strong>{escape(n)}</strong><small class="{"match" if matched else "miss"}">{label}</small>{edit}</li>')
        note = f"Guess {j+1} · {sum(ok for ok,_ in facts)} of 5 match"
        if j:
            swaps = sum(changed for _,changed in facts)
            note += f" · {swaps} {'swap' if swaps==1 else 'swaps'}"
        report.append(f'<article><h3>{note}</h3><ul>{"".join(cards)}</ul></article>')
    token=f'<input type="hidden" name="stamp" value="{escape(game.stamp)}">'
    if game.finished(target):
        if game.won(target):
            status=f"You matched Rav’s starting five in {len(attempts)}."
            reveal=""
        else:
            status="Five guesses used. Here is Rav’s lineup."
            reveal='<ul class="answer">'+"".join(f"<li><b>{p}</b> {escape(n)}</li>" for p,n in zip(POSITIONS,target))+"</ul>"
        panel=f'<section id="lineup" tabindex="-1" aria-labelledby="lineup-title"><h2 id="lineup-title">Final whistle</h2><p>{status}</p>{reveal}<form method="post" action="/restart">{token}<button>Play again</button></form></section>'
    else:
        forms=[]
        current=draft if draft is not None else tuple(n if last and n==t else "" for n,t in zip(last or ("",)*5,target))
        notebook = position_notebook(roster, attempts, target)
        for p,label,pick in zip(POSITIONS,LABELS,current,strict=True):
            known, untried, misses = notebook[p]
            opts=['<option value="">Choose a player</option>']
            groups=(("Confirmed match",known),("Untried players",untried),("Previously ruled out",misses))
            for group, players in groups:
                if players:
                    opts.append(f'<optgroup label="{group}">')
                    opts.extend(f'<option{" selected" if name==pick else ""}>{escape(name)}</option>' for name in players)
                    opts.append('</optgroup>')
            forms.append(f'<label for="{p}"><span><b>{p}</b> {label}<span class="evidence-count">{len(known)} confirmed · {len(untried)} untried · {len(misses)} ruled out</span></span><select required id="{p}" name="{p}">{"".join(opts)}</select></label>')
        progress=f"Guess {len(attempts)+1} of {ATTEMPTS}"
        panel=(f'<section id="lineup" tabindex="-1" aria-labelledby="lineup-title"><header><h2 id="lineup-title">Set your five</h2>'
               f'<span class="label">{progress}</span></header><p>Select one player in each position. Matches carry to your next guess, but you can change them. The notebook groups each roster by your previous match feedback. No pick is blocked.</p>'
               f'<form method="post" action="/guess">{token}<div class="slots">{"".join(forms)}</div><button>Submit lineup</button></form></section>')
    return sheet.substitute(lineup=panel, status=f'<p class="notice" role="alert">{escape(notice)}</p>' if notice else "",
        reports="".join(reversed(report)) or '<p class="quiet">Your first submitted lineup starts the scout report.</p>')

def make_app(roster, target):
    games={}
    lock=Lock()
    def app(env,start):
        def respond(status, message, headers=()):
            body=message.encode("utf-8")
            start(status,[("Content-Type","text/html; charset=utf-8"),("Content-Length",str(len(body))),
                         ("Cache-Control","no-store"),("X-Content-Type-Options","nosniff"),*headers])
            return [body]
        method,url=env["REQUEST_METHOD"],env.get("PATH_INFO","/")
        if (method,url) not in {("GET","/"),("POST","/guess"),("POST","/restart")}:
            return respond("404 Not Found","<h1>Page not found</h1>")
        cookies=SimpleCookie()
        try: cookies.load(env.get("HTTP_COOKIE",""))
        except CookieError: pass
        held=cookies.get("scout_session")
        token=held.value if held is not None else ""
        with lock:
            now=time.monotonic()
            for key in [k for k,g in games.items() if now-g.touched > 7200]:
                del games[key]
            if token not in games:
                if method != "GET":
                    return respond("409 Conflict",'<p>This local game expired. <a href="/">Start a new game</a>.</p>')
                if len(games)>=64:
                    del games[min(games,key=lambda k:games[k].touched)]
                token=token_urlsafe(24)
                games[token]=Game()
            game=games[token]
            game.touched=now
            h=[("Set-Cookie",f"scout_session={token}; Path=/; HttpOnly; SameSite=Strict")]
            if method=="GET":
                return respond("200 OK",view(game,roster,target),h)
            try:
                size=int(env.get("CONTENT_LENGTH") or 0)
                if not 0<size<=4096: raise ValueError("Invalid form size")
                form=parse_qs(env["wsgi.input"].read(size).decode(),strict_parsing=True,max_num_fields=6,keep_blank_values=True)
                def field(p):
                    values=form.get(p,[])
                    if len(values)!=1: raise ValueError("Missing or repeated value")
                    return values[0]
                if field("stamp")!=game.stamp:
                    return respond("409 Conflict",view(game,roster,target,notice="That page is out of date. No guess was used."),h)
                if not game.finished(target) and url=="/guess":
                    submission=tuple(field(p) for p in POSITIONS)
                    if any(n not in roster[p] for p,n in zip(POSITIONS,submission)):
                        raise ValueError("Choose a roster player in each position")
                    game.attempts.append(submission)
                    game.stamp=token_urlsafe(18)
                elif game.finished(target) and url=="/restart":
                    games[token]=Game()
                else:
                    return respond("409 Conflict",view(game,roster,target,notice="That action is not available now. No guess was used."),h)
            except (UnicodeError,ValueError):
                return respond("400 Bad Request",view(game,roster,target,notice="Choose an available player for every position. No guess was used."),h)
            return respond("303 See Other","",[*h,("Location","/")])
    return app

def main():
    flags=argparse.ArgumentParser(description=__doc__)
    flags.add_argument("--original",type=Path,default=HOME/"../../src/app/App.tsx")
    flags.add_argument("--port",type=int,default=8791)
    args=flags.parse_args()
    with make_server("127.0.0.1",args.port,make_app(*read_original(args.original))) as httpd:
        print(f"Scouting version at http://127.0.0.1:{args.port}/",flush=True)
        httpd.serve_forever()
if __name__=="__main__":
    main()
