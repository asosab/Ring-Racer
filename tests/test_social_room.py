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


def restore_room(path):
    room=SocialRoom(path)
    room.update({'id':'a','name':'Ana','area':'street','x':-4,'z':-3})
    return room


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
            snapshot = room.snapshot('a')
            self.assertEqual(len(snapshot['visitors']),2)
            self.assertEqual(snapshot['visitors'][1]['z'],-5.85)
            self.assertEqual(snapshot['messages'][0]['name'],'Ana')
            self.assertEqual(restore_room(path).snapshot('a')['messages'][0]['text'],'Hola desde la calle')
            now[0]=16
            self.assertEqual(room.snapshot()['visitors'],[])

    def test_spatial_window_and_persistence(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.sqlite3'
            now=[10000]
            room=SocialRoom(path, clock=lambda: 0, wall_clock=lambda: now[0])
            def place(key,x,z,area='centro'):
                room.update({'id':key,'name':key,'area':area,'x':x,'z':z})
            def texts(key):
                return [m['text'] for m in room.snapshot(key)['messages']]
            place('a',0,0)
            room.send('a','plaza')
            place('a',100,0)
            place('b',19.99,0)
            self.assertEqual(texts('b'),['plaza'])
            place('b',20,0)
            self.assertEqual(texts('b'),[])
            self.assertEqual(texts('a'),['plaza'])
            place('b',0,0)
            room.send('b','respuesta')
            place('a',0,0)
            self.assertEqual(texts('a'),['plaza','respuesta'])
            # The street and centro views share the same map frame.
            place('c',-7,-7.55,'street')
            self.assertEqual(texts('c'),['plaza','respuesta'])
            restored=SocialRoom(path, clock=lambda: 0, wall_clock=lambda: now[0])
            restored.update({'id':'a','area':'centro','x':100,'z':0})
            self.assertEqual([m['text'] for m in restored.snapshot('a')['messages']],['plaza'])
            now[0]+=1799
            self.assertEqual(texts('a'),['plaza','respuesta'])
            now[0]+=1
            self.assertEqual(texts('a'),[])
            self.assertEqual(texts('b'),[])
            self.assertEqual(room.snapshot()['messages'],[])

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
                post('/api/presence',{'id':'b','name':'Luis','area':'balcony','x':-6,'z':-5.85})
                post('/api/chat',{'id':'b','text':'Buenas'})
                with urlopen(base+'/api/social') as response: result=json.load(response)
                self.assertEqual(result['messages'],[])
                result=post('/api/presence',{'id':'a','name':'Ana','area':'street'})
                self.assertEqual({v['name'] for v in result['visitors']},{'Ana','Luis'})
                self.assertEqual(result['messages'][-1]['text'],'Buenas')
                self.assertEqual(len(post('/api/social-leave',{'id':'a'})['visitors']),1)
            finally:
                http.shutdown();http.server_close();thread.join();server.SOCIAL=original
