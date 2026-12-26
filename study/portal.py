"""One question to a city's open data portal, in its own query language."""
import json
import time
import urllib.parse
import urllib.request

AGENT = {"User-Agent": "too-early-to-say/1.0"}


def ask(domain, dataset, query, tries=3):
    url = f"https://{domain}/resource/{dataset}.json?" + urllib.parse.urlencode({"$query": query})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=170) as answer:
                return json.load(answer), answer.headers.get("Last-Modified", "")
        except OSError:
            if attempt == tries - 1:
                raise
            time.sleep(5 * (attempt + 1))
