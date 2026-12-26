import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from social_room import SocialRoom
import server


class SocialTests(unittest.TestCase):
    def test_new_visitors_spawn_apart(self):
        with tempfile.TemporaryDirectory() as directory:
            room=SocialRoom(Path(directory)/'game.sqlite3')
            room.update({'id':'a','name':'Ana','spawn':True})
            room.update({'id':'b','name':'Luis','spawn':True})
            self.assertNotEqual(room.visitors['a']['x'],room.visitors['b']['x'])
            room.update({'id':'b','name':'Luis','x':7,'z':0})
            self.assertEqual(room.visitors['b']['x'],7)

    def test_presence_chat_and_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'game.sqlite3'
            now = [0]
            room = SocialRoom(path, lambda: now[0])
            room.update({'id':'a','name':'Ana','area':'street','x':-4,'z':-3})
            room.update({'id':'b','name':'Luis','area':'balcony','x':2})
            room.send('a','Hola desde la calle')
            snapshot = room.snapshot()
            self.assertEqual(len(snapshot['visitors']),2)
            self.assertEqual(snapshot['visitors'][1]['z'],-5.85)
            self.assertEqual(snapshot['messages'][0]['name'],'Ana')
            self.assertEqual(SocialRoom(path).snapshot()['messages'][0]['text'],'Hola desde la calle')
            now[0]=16
            self.assertEqual(room.snapshot()['visitors'],[])

    def test_two_clients_share_http_room(self):
        with tempfile.TemporaryDirectory() as directory:
            original=server.SOCIAL
            server.SOCIAL=SocialRoom(Path(directory)/'game.sqlite3')
            http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
            thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
            base='http://127.0.0.1:'+str(http.server_port)
            def post(path,data):
                req=Request(base+path,json.dumps(data).encode(),{'Content-Type':'application/json'})
                with urlopen(req) as response: return json.load(response)
            try:
                post('/api/presence',{'id':'a','name':'Ana','area':'street'})
                post('/api/presence',{'id':'b','name':'Luis','area':'balcony'})
                post('/api/chat',{'id':'b','text':'Buenas'})
                with urlopen(base+'/api/social') as response: result=json.load(response)
                self.assertEqual({v['name'] for v in result['visitors']},{'Ana','Luis'})
                self.assertEqual(result['messages'][-1]['text'],'Buenas')
                self.assertEqual(len(post('/api/social-leave',{'id':'a'})['visitors']),1)
            finally:
                http.shutdown();http.server_close();thread.join();server.SOCIAL=original
