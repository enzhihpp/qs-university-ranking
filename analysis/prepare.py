"""Rebuild the reviewed QS snapshot and pre-project the local world-atlas geometry."""
import json, re, sys, math
from datetime import datetime, timezone
from pathlib import Path
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "QS World Univ Ranking 2018.xlsx"
METRICS = ("Academic", "Employer", "Citations", "H")
areas = dict(zip(["Arts & Humanities","Engineering & Technology","Life Sciences & Medicine","Natural Sciences","Social Sciences & Management"],
                 "艺术与人文 工程与技术 生命科学与医学 自然科学 社会科学与管理".split()))
subjects = dict(line.split("|") for line in """Archaeology|考古学
Architecture|建筑与建成环境
Art & Design|艺术与设计
Classics|古典学与古代史
English Language|英语语言文学
History$|历史学
Linguistics|语言学
Modern Languages|现代语言
Performing Arts|表演艺术
Philosophy|哲学
Theology|神学与宗教研究
Computer Science|计算机科学与信息系统
Engineering - Chemical|化学工程
Engineering - Civil|土木与结构工程
Engineering - Electrical|电气与电子工程
Engineering - Mechanical|机械、航空与制造工程
Engineering - Mineral|矿物与采矿工程
Agriculture|农业与林业
Anatomy|解剖学与生理学
Biological|生物科学
Dentistry|牙医学
Medicine|医学
Nursing|护理学
Pharmacy|药学与药理学
Psychology|心理学
Veterinary Science|兽医学
Chemistry|化学
Earth & Marine Sciences|地球与海洋科学
Environmental Sciences|环境科学
Geography|地理学
Materials Science|材料科学
Mathematics|数学
Physics|物理与天文学
Accounting|会计与金融
Anthropology|人类学
Business|商业与管理研究
Communication|传播与媒体研究
Development Studies|发展研究
Economics & Econometrics|经济学与计量经济学
Education|教育与培训
Hospitality|酒店与休闲管理
Law|法学
Library|图书馆与信息管理
Politics|政治与国际研究
Social Policy|社会政策与行政管理
Sociology|社会学
Sports-related Subjects|体育相关学科
Statistics|统计与运筹学""".splitlines())
countries = dict(zip("Argentina|Australia|Austria|Belgium|Brazil|Canada|Chile|China|Colombia|Costa Rica|Croatia|Cyprus|Czech Republic|Denmark|Egypt|Estonia|Finland|France|Germany|Ghana|Greece|Hong Kong|Hungary|India|Indonesia|Iran|Ireland|Israel|Italy|Japan|Jordan|Kazakhstan|Kenya|Lebanon|Lithuania|Luxembourg|Macau|Malaysia|Mexico|Netherlands|New Zealand|Nigeria|Norway|Pakistan|Peru|Philippines|Poland|Portugal|Puerto Rico|Qatar|Romania|Russia|Saudi Arabia|Serbia|Singapore|Slovakia|Slovenia|South Africa|South Korea|Spain|Sweden|Switzerland|Taiwan|Tanzania|Thailand|Turkey|Uganda|Ukraine|United Arab Emirates|United Kingdom|United States|Uruguay|Venezuela|Vietnam".split("|"),
"阿根廷 澳大利亚 奥地利 比利时 巴西 加拿大 智利 中国内地 哥伦比亚 哥斯达黎加 克罗地亚 塞浦路斯 捷克 丹麦 埃及 爱沙尼亚 芬兰 法国 德国 加纳 希腊 中国香港 匈牙利 印度 印度尼西亚 伊朗 爱尔兰 以色列 意大利 日本 约旦 哈萨克斯坦 肯尼亚 黎巴嫩 立陶宛 卢森堡 中国澳门 马来西亚 墨西哥 荷兰 新西兰 尼日利亚 挪威 巴基斯坦 秘鲁 菲律宾 波兰 葡萄牙 波多黎各 卡塔尔 罗马尼亚 俄罗斯 沙特阿拉伯 塞尔维亚 新加坡 斯洛伐克 斯洛文尼亚 南非 韩国 西班牙 瑞典 瑞士 中国台湾 坦桑尼亚 泰国 土耳其 乌干达 乌克兰 阿联酋 英国 美国 乌拉圭 委内瑞拉 越南".split(),strict=True))
names = dict(line.split("|") for line in """Beijing Foreign Studies University|北京外国语大学
Beijing Forestry University|北京林业大学
Beijing Jiaotong University|北京交通大学
Beijing University of Chemical Technology|北京化工大学
Beijing University of Posts and Telecommunications|北京邮电大学
Beijing University of Technology|北京工业大学
Central South University|中南大学
Central University of Finance and Economics|中央财经大学
China Central Academy of Fine Arts|中央美术学院
China Pharmaceutical University|中国药科大学
China University of Petroleum|中国石油大学
China University of Political Science and Law|中国政法大学
Chongqing University|重庆大学
Dalian University of Technology|大连理工大学
Donghua University|东华大学
East China Normal University|华东师范大学
East China University of Science and Technology|华东理工大学
HeFei University of Technology|合肥工业大学
Huazhong Agricultural University|华中农业大学
Hunan University|湖南大学
Institute For Tourism Studies|旅游学院（Institute For Tourism Studies）
Jiangnan University|江南大学
Jilin University|吉林大学
Jinan University (China)|暨南大学
Lanzhou University|兰州大学
Nanjing Agricultural University|南京农业大学
Nanjing University of Aeronautics and Astronautics|南京航空航天大学
Nanjing University of Science and Technology|南京理工大学
North China Electric Power University|华北电力大学
Northeast Agricultural University|东北农业大学
Northeast Forestry University|东北林业大学
Northwest Agriculture and Forestry University|西北农林科技大学
Northwestern Polytechnical University|西北工业大学
Ocean University of China|中国海洋大学
Shandong University|山东大学
Shangdong Agricultural University|山东农业大学
Shanghai International Studies University|上海外国语大学
Shanghai University|上海大学
Shanghai University of Finance and Economics|上海财经大学
Sichuan University|四川大学
Soochow University|苏州大学
South China Agricultural University|华南农业大学
South China University of Technology|华南理工大学
University of Chinese Academy of Sciences|中国科学院大学
University of Electronic Science and Technology of China|电子科技大学
University of International Business and Economics|对外经济贸易大学
University of Science and Technology Beijing|北京科技大学
Wuhan University of Technology|武汉理工大学
Xiamen University|厦门大学
Xidian University|西安电子科技大学
Zhengzhou University|郑州大学
Peking University|北京大学
Tsinghua University|清华大学
Fudan University|复旦大学
Shanghai Jiao Tong University|上海交通大学
Zhejiang University|浙江大学
University of Science and Technology of China|中国科学技术大学
Wuhan University|武汉大学
Nanjing University|南京大学
Beijing Normal University|北京师范大学
Tongji University|同济大学
Harbin Institute of Technology|哈尔滨工业大学
Sun Yat-sen University|中山大学
China Agricultural University|中国农业大学
Tianjin University|天津大学
Xi'an Jiaotong University|西安交通大学
Renmin (People’s) University of China|中国人民大学
Southeast University|东南大学
Nankai University|南开大学
Huazhong University of Science and Technology|华中科技大学
China University of Geosciences|中国地质大学
China University of Mining and Technology|中国矿业大学
Beihang University|北京航空航天大学
Beijing Institute of Technology|北京理工大学
University of Cambridge|剑桥大学
University of Oxford|牛津大学
Harvard University|哈佛大学
Stanford University|斯坦福大学
University of Toronto|多伦多大学
University of Michigan|密歇根大学
The University of Melbourne|墨尔本大学
University of California, Berkeley (UCB)|加州大学伯克利分校
University of California, Los Angeles (UCLA)|加州大学洛杉矶分校
University of British Columbia|不列颠哥伦比亚大学
The University of Tokyo|东京大学
Columbia University|哥伦比亚大学
The University of Sydney|悉尼大学
National University of Singapore (NUS)|新加坡国立大学
University of Hong Kong (HKU)|香港大学
Cornell University|康奈尔大学
Yale University|耶鲁大学
Massachusetts Institute of Technology (MIT)|麻省理工学院
Seoul National University (SNU)|首尔大学
UCL (University College London)|伦敦大学学院
Australian National University (ANU)|澳大利亚国立大学
University of Pennsylvania|宾夕法尼亚大学
University of Chicago|芝加哥大学
The University of Manchester|曼彻斯特大学
McGill University|麦吉尔大学
Princeton University|普林斯顿大学
University of Edinburgh|爱丁堡大学
Monash University|蒙纳士大学
New York University (NYU)|纽约大学
University of Texas at Austin|得克萨斯大学奥斯汀分校
The Chinese University of Hong Kong (CUHK)|香港中文大学
The University of New South Wales (UNSW)|新南威尔士大学
University of Illinois at Urbana-Champaign|伊利诺伊大学厄巴纳香槟分校
The University of Queensland (UQ)|昆士兰大学
Carnegie Mellon University|卡内基梅隆大学
ETH Zurich (Swiss Federal Institute of Technology)|苏黎世联邦理工学院
Delft University of Technology|代尔夫特理工大学
Wageningen University|瓦赫宁根大学
Imperial College London|帝国理工学院
Georgia Institute of Technology|佐治亚理工学院
University of Washington|华盛顿大学
California Institute of Technology (Caltech)|加州理工学院""".splitlines())

def num(x):
    return x if isinstance(x,(int,float)) else None

def rank(x):
    s = str(x or "").strip()
    if not s: return None
    if not re.fullmatch(r"=?\d+(-\d+)?=?",s): raise ValueError(s)
    return s

def extract():
    wb = load_workbook(SOURCE,read_only=True,data_only=True)
    rows, keys = [], set()
    assert set(wb.sheetnames)==set(subjects)|set(areas)|{"Main"}
    for title,subject in subjects.items():
        it=wb[title].iter_rows(values_only=True,max_col=9)
        head=[]
        for r in it:
            if r[2:4]==("Institution","Country"):
                assert tuple(map(str,r[:2]))==("2018","2017") and r[4:8]==METRICS, (title,r)
                break
            head.append(r)
        weights={r[4]:num(r[5]) for r in head if r[4] in METRICS}
        assert set(weights)==set(METRICS) and math.isclose(sum(x or 0 for x in weights.values()),1)
        area=areas["Social Sciences & Management" if title=="Anthropology" else head[2][2]]
        for n,r in enumerate(it,len(head)+2):
            if not r[2] and not r[0]: continue
            school=r[2].strip()
            pos=rank(r[0])
            assert school and pos and (school,title) not in keys
            keys.add((school,title))
            lower=int(pos.strip("=").split("-")[0])
            band=next((v for k,v in [(10,"01–10"),(20,"11–20"),(50,"21–50"),(100,"51–100"),(200,"101–200")] if lower<=k),"201 及以后")
            rows.append(dict(area=area,subject=subject,school=names.get(school,school),institution=school,country=countries[r[3]],band=band,
                rank=pos,previous=rank(r[1]),academic=num(r[4]),employer=num(r[5]),citations=num(r[6]),h=num(r[7]),score=num(r[8]),
                **{f"w{i}":round(weights[k]*100) if weights[k]!=None else None for i,k in enumerate(METRICS)},sheet=title,row=n))
    wb.close()
    assert len(rows)==11533 and len({r["school"] for r in rows})==1128
    return rows

def snapshot(rows):
    src=dict(label="QS 2018 世界大学学科排名 · 48 张学科表",files=[SOURCE.name],
        evidenceFlow=[dict(title="数据提取",detail="按表名选取 48 个学科，读取各表 A:I 的 2018、2017 名次及各项评分，按 E 列指标名提取 F 列权重。sheet 和 row 可定位原行。"),
                      dict(title="院校与学科",detail="按英文校名去首尾空格后去重，保留原名。学科领域按目录，Anthropology 分表 C3 标为人文，按目录 J12 归入社会科学与管理。")],
        metricDefinitions=[dict(label=a,definition=b) for a,b in [
        ("上榜席位","同一所高校在一个学科中上榜计一个席位。剔除五张领域总榜。"),("前 N 名","按原始名次含并列计数，榜单中的等号表示并列，区间不取中点。"),
        ("评分","academic、employer、citations、h 依次为学术声誉、雇主声誉、篇均引用与 H 指数得分。score 为公布总分，未公布留空。"),
        ("两年变化","仅比较两年均有确切名次的同校同学科记录。2017 名次减 2018 名次，正数代表上升。"),
        ("权重模拟","w0 至 w3 为原始权重百分数。选定学科内使用有完整计分项的高校，按调整权重归一化加权，保留两位小数，同分同名次。")]],
        caveats=["各学科收录规模不同，未收录不等于零。地域沿用原表分组，China 显示为中国内地。","古典学与古代史、图书馆与信息管理没有上年名次。2018 年未上榜的记录不在样本内。"])
    return dict(title="QS 2018 世界大学学科排名",surface="dashboard",status="ready",buildStatus="creating",generatedAt=datetime.now(timezone.utc).isoformat(),
        exportPreferences=dict(selected=None,destinations=[]),
        filters=[dict(id=f,field=f,label=l,defaultValue=[] if f=="school" else "all",multiple=f=="school",queryIds=["qs"]) for f,l in [("area","学科领域"),("subject","细分学科"),("country","国家或地区"),("band","排名区间"),("school","高校")]],
        queries=dict(qs=dict(rows=rows,source=src,methods=[dict(language="text",code="运行 analysis/prepare.py。保留原名、名次、原表位置和各项分数，按指标名读取权重。聚合前应用页面筛选，按学校或国家、地区汇总学科席位。")])))

if __name__=="__main__":
    rows=extract()
    print(len(rows),len({r['country'] for r in rows}))
    target=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/"qs-dashboard/src/data.json"
    data=snapshot(rows)
    if target.exists():
        existing=json.loads(target.read_text())
        if "id" in existing: data["id"]=existing["id"]
        data["buildStatus"]="updating"
    target.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))

