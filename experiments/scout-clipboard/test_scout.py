import argparse
from http.cookiejar import CookieJar
from pathlib import Path
import re
from threading import Thread
import unittest
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, build_opener
from wsgiref.simple_server import WSGIRequestHandler,make_server

from scout import POSITIONS, make_app, read_original, scout, position_notebook

class Silent(WSGIRequestHandler):
    def log_message(self,*_): pass

class GameTest(unittest.TestCase):
    def setUp(self):
        self.app=make_server("127.0.0.1",0,make_app(ROSTER,TARGET),handler_class=Silent)
        self.worker=Thread(target=self.app.serve_forever,daemon=True)
        self.worker.start()
        self.client=self.browser()
        self.wrong=tuple(next(n for n in ROSTER[p] if n!=t) for p,t in zip(POSITIONS,TARGET))
    def tearDown(self):
        self.app.shutdown()
        self.worker.join()
        self.app.server_close()
    def browser(self): return build_opener(HTTPCookieProcessor(CookieJar()))
    def get(self,path="/",data=None,client=None):
        with (client or self.client).open(f"http://127.0.0.1:{self.app.server_port}"+path,data,timeout=3) as r:
            self.assertEqual(r.status,200)
            self.assertIn("no-store",r.headers.get("Cache-Control"))
            return r.read().decode()
    def ticket(self,page): return re.search(r'name="stamp" value="([^"]+)"',page)[1]
    def submit(self,guess,page):
        return self.get("/guess",urlencode(dict(zip(POSITIONS,guess),stamp=self.ticket(page))).encode())
    def test_replay_and_correct_picks(self):
        initial=self.get()
        self.assertIn("Guess 1 of 5",initial)
        partial=TARGET[:2]+self.wrong[2:]
        state=self.submit(partial,initial)
        self.assertIn("Guess 1 · 2 of 5 match",state)
        self.assertIn("Guess 2 of 5",state)
        self.assertIn(f"<option selected>{TARGET[0]}</option>",state)
        invalid=dict(zip(POSITIONS,partial),stamp=self.ticket(state),C=TARGET[0])
        with self.assertRaises(HTTPError) as fail:
            self.get("/guess",urlencode(invalid).encode())
        self.assertEqual(fail.exception.code,400)
        self.assertIn("Guess 2 of 5",self.get())
        with self.assertRaises(HTTPError) as fail: self.submit(partial,initial)
        self.assertEqual(fail.exception.code,409)
        latest=self.submit(TARGET,state)
        self.assertIn("Guess 2 · 5 of 5 match · 3 swaps",latest)
        self.assertIn("You matched Rav’s starting five in 2",latest)
        self.assertNotIn('action="/guess"',latest)
    def test_loss_restart_and_isolation(self):
        page=self.get()
        for i in range(1,6):
            page=self.submit(self.wrong,page)
            self.assertIn(f"Guess {i} · 0 of 5 match",page)
        self.assertIn("Five guesses used",page)
        self.assertIn("Guess 1 of 5",self.get(client=self.browser()))
        restarted=self.get("/restart",urlencode({"stamp":self.ticket(page)}).encode())
        self.assertIn("Guess 1 of 5",restarted)
        self.assertNotIn("Guess 5 ·",restarted)
    def test_notebook_uses_all_guesses_without_blocking_repeats(self):
        initial=self.get()
        self.assertEqual(initial.count('0 confirmed · 25 untried · 0 ruled out'),5)
        partial=TARGET[:1]+self.wrong[1:]
        state=self.submit(partial,initial)
        self.assertIn('1 confirmed · 24 untried · 0 ruled out',state)
        self.assertEqual(state.count('0 confirmed · 24 untried · 1 ruled out'),4)
        self.assertIn('<optgroup label="Confirmed match">',state)
        self.assertIn('<optgroup label="Previously ruled out">',state)
        next_wrong=next(n for n in ROSTER["SG"] if n not in (self.wrong[1],TARGET[1]))
        changed=self.wrong[:1]+(next_wrong,)+self.wrong[2:]
        state=self.submit(changed,state)
        self.assertIn('0 confirmed · 23 untried · 2 ruled out',state)
        self.assertIn('1 confirmed · 23 untried · 1 ruled out',state)
        state=self.submit(changed,state)
        self.assertIn("Guess 4 of 5",state)
        self.assertIn('0 confirmed · 23 untried · 2 ruled out',state)
        known,untried,misses=position_notebook(ROSTER,[partial,changed,changed],TARGET)["SG"]
        self.assertEqual(known,())
        self.assertEqual(set(misses),{self.wrong[1],next_wrong})
        self.assertIn(TARGET[1],untried)
    def test_fact_counts_and_original_fixture(self):
        self.assertEqual([len(ROSTER[p]) for p in POSITIONS],[25]*5)
        self.assertIn("De'Aaron Fox",ROSTER["PG"])
        self.assertEqual(scout(TARGET,TARGET,self.wrong),((True,True),)*5)
        self.assertEqual(scout(TARGET,self.wrong),((False,False),)*5)
if __name__=="__main__":
    import sys
    arg=argparse.ArgumentParser()
    arg.add_argument("original",type=Path)
    ROSTER,TARGET=read_original(arg.parse_args().original)
    unittest.main(argv=sys.argv[:1])
