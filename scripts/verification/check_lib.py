"""Reproducible evaluation fixture. Only runs against the disposable librarytest database."""
from pathlib import Path
import subprocess
import json
import urllib.request
import urllib.error
import http.cookiejar
import time

import os
project = os.environ["LIBRARY_EVAL_PROJECT"]
if not project.startswith("library-verify-"):
    raise ValueError("Only a disposable evaluation environment is allowed")
base = "http://127.0.0.1:15175/api/"
def sql(statement):
    return subprocess.check_output(["docker","compose","-p",project,"exec","-T","db","psql","-X","-At","-v","ON_ERROR_STOP=1","-U","library","-d","librarytest"], input=statement.encode()).decode().strip()

def api(client, route, body=None, method=None):
    req = urllib.request.Request(base+route, data=json.dumps(body).encode() if body is not None else None,
        method=method, headers={"Content-Type":"application/json","X-Library-Request":"1"})
    with client.open(req,timeout=13) as response:
        return json.loads(response.read() or b"null")

def login(user):
    client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    api(client, "auth/login", {"username":user,"password":"CounterTest-123" if user=="TESTSTAFF" else "TestReader-123"})
    return client

# Original, fictional catalog descriptions for automated acceptance tests.
topics = [
("Vườn trên sân thượng","trồng rau trong chậu trên mái nhà","cách chăm cây khi không có sân vườn"),
("Bản đồ bầu trời","nhận biết các chòm sao và thiên thể","quan sát sao vào ban đêm"),
("Dòng điện quanh ta","mạch điện, pin và bóng đèn","làm thế nào đèn sáng khi nối dây"),
("Hành trình của nước","mưa, mây và vòng tuần hoàn của nước","vì sao nước biển biến thành mưa"),
("Sức khỏe khi chạy bộ","luyện tập chạy đường dài và nhịp thở","tập chạy để tăng sức bền"),
("Tập vẽ chân dung","vẽ khuôn mặt bằng bút chì","học phác họa gương mặt người"),
("Bí mật đại dương","rạn san hô và sinh vật biển","đời sống dưới đáy biển"),
("Giai điệu đầu tiên","hợp âm và cách chơi đàn guitar","tự học đàn ghi ta"),
("Nhật ký đạp xe","chuyến đi bằng xe đạp qua miền núi","du lịch bằng xe hai bánh"),
("Bếp nhà cuối tuần","làm bánh mì và ủ bột","cách nướng bánh tại nhà"),
("Góc học tập","quản lý thời gian và kế hoạch ôn thi","sắp xếp lịch học trước kỳ thi"),
("Mùa chim trở về","chim di cư và nơi làm tổ","vì sao chim bay đi vào mùa đông"),
("Người bạn bốn chân","chăm sóc chó con và huấn luyện thú cưng","nuôi cún trong nhà"),
("Khám phá núi lửa","dung nham và hoạt động phun trào","đá nóng chảy từ lòng đất"),
("Kính hiển vi","quan sát tế bào và vi khuẩn","thế giới của sinh vật cực nhỏ"),
("Cầu qua sông","thiết kế cầu và kết cấu chịu lực","xây cầu để vượt sông"),
("Những nét chữ","luyện viết thư pháp và mực tàu","nghệ thuật viết chữ đẹp"),
("Ký ức phố cổ","nhà cổ và kiến trúc đô thị","tìm hiểu các ngôi nhà xưa"),
("Điện ảnh học đường","quay phim và dựng video","cách làm phim ngắn"),
("Vũ điệu của ong","ong mật, hoa và thụ phấn","cách ong tìm mật")]
def seed():
    if sql("SELECT current_database()") != "librarytest":
        raise ValueError("Wrong database")
    staff=login("TESTSTAFF")
    for i in range(1,21):
        if not sql(f"SELECT id FROM library_reader WHERE id='R{i:02}'"):
            api(staff,"library/readers",dict(id=f"R{i:02}",name=f"Độc giả giả lập {i}",expiry="2032-12-31",password="TestReader-123"))
    rows = ["BEGIN;"]
    for i in range(1,61):
        title,topic,_=topics[(i-1)%20]
        group=(i-1)//20
        label=["Khám phá","Thực hành","Chuyên đề"][group]
        description=f"Cuốn sách giới thiệu {topic}. Người đọc tìm hiểu các khái niệm cơ bản qua hình minh họa. Mỗi chương có một bài tập nhỏ để tự thực hành. Phần cuối gợi ý cách ghi lại kết quả."
        if i in (9,10):
            description=""
        rows.append(f"INSERT INTO library_book(id,title,author,genre,description) VALUES ('B{i:02}','{title} · {label}','Nhóm biên soạn {i}','Chủ đề {(i-1)%10}','{description}') ON CONFLICT DO NOTHING;")
        for j in range(1,3 if i<=30 else 2):
            rows.append(f"INSERT INTO library_copy(barcode,book_id,shelf) VALUES ('C{i:02}{j}','B{i:02}','A-{i:02}') ON CONFLICT DO NOTHING;")
    for i in range(1,41):
        reader=(i-1)%20+1
        age=22 if i<=32 else 18 if i<=36 else 4
        returned="current_date-12" if i<=32 else "NULL"
        rows.append(f"INSERT INTO library_loan(id,barcode,reader_id,start_date,due,original_due,returned) VALUES ('L{i:02}','C{i:02}1','R{reader:02}',current_date-{age},current_date-{age}+14,current_date-{age}+14,{returned}) ON CONFLICT DO NOTHING;")
    sql("\n".join(rows+["COMMIT;"]))
    counts=sql("SELECT (SELECT count(*) FROM library_book),(SELECT count(*) FROM library_copy),(SELECT count(*) FROM library_reader),(SELECT count(*) FROM library_loan)")
    assert counts=="60|90|20|40",counts
    print("Fixture",counts,flush=True)

if __name__=="__main__":
    seed()
