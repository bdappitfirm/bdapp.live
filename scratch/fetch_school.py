import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

urls = [
    "https://bdedu.bd/api/schools/35848/",
    "https://bdedu.bd/api/public/school/?id=35848",
    "https://bdedu.bd/api/schools/?id=35848",
    "https://bdedu.bd/website/?school=35848",
    "http://127.0.0.1:8000/api/schools/35848/"
]

for url in urls:
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, context=ctx, timeout=5)
        html_or_json = res.read().decode('utf-8', errors='ignore')
        print(f"=== URL: {url} (Status {res.status}) ===")
        if 'json' in res.headers.get('Content-Type', '') or html_or_json.startswith('{'):
            print(html_or_json[:1000])
        else:
            # Look for school title or domain or subdomain in HTML
            print("HTML Length:", len(html_or_json))
            for line in html_or_json.splitlines():
                if any(k in line.lower() for k in ['subdomain', 'domain', 'school', 'title', '35848', 'balia', 'bn institute']):
                    print("  Match line:", line.strip()[:200])
    except Exception as e:
        print(f"Failed {url}: {e}")
