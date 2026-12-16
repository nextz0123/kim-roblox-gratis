import json
import os
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.request import Request, urlopen

API = 'https://api.builtbybit.com/v2/resources/discover/'
SITE = 'https://builtbybit.com/'
OUTPUT = Path('data/builtbybit.json')

def request(route, token, **query):
    url = API + route + '?' + urlencode(query)
    req = Request(url, headers={'Authorization': 'Token ' + token, 'Accept': 'application/json'})
    for attempt in range(5):
        try:
            with urlopen(req, timeout=35) as response:
                payload = json.load(response)
            if payload.get('result') != 'success':
                raise RuntimeError('BuiltByBit retornou um erro na consulta.')
            return payload['data']
        except HTTPError as error:
            if error.code not in {429, 500, 502, 503, 504} or attempt == 4:
                raise RuntimeError(f'API {route}: HTTP {error.code}. Verifique o token e os escopos Discover.') from None
            try:
                delay = int(error.headers.get('Retry-After', ''))
            except ValueError:
                delay = 2 ** (attempt + 1)
            time.sleep(max(1, delay))

def branch(categories):
    for category in categories:
        yield category
        yield from branch(category.get('Children') or [])

def resource_url(resource):
    candidate = urljoin(SITE, resource.get('url') or '')
    parsed = urlsplit(candidate)
    if parsed.scheme == 'https' and parsed.hostname == 'builtbybit.com' and parsed.path.startswith('/resources/'):
        return parsed._replace(query='', fragment='').geturl()
    return urljoin(SITE, f'resources/{resource["resource_id"]}/')

def image_url(value):
    if not isinstance(value, str) or not value:
        return None
    url = urljoin(SITE, value)
    parsed = urlsplit(url)
    return url if parsed.scheme == 'https' and parsed.hostname and not parsed.username else None

def list_resources(token, category_id):
    page = 1
    while True:
        result = request('resources', token, category_id=category_id, page=page, per_page=100, **{'with': 'Category,Creator'})
        stats = result['stats']
        if int(stats['page']) != page:
            raise RuntimeError(f'A API respondeu com outra página durante a leitura da página {page}.')
        yield from result['resources']
        if page >= int(stats['max_page']):
            break
        page += 1
        time.sleep(0.35)

def build(token):
    categories = list(branch(request('categories', token, **{'with': 'Children'})['categories']))
    roblox = next((row for row in categories if row.get('title', '').strip().casefold() == 'roblox'), None)
    if not roblox:
        raise RuntimeError('Categoria Roblox não encontrada na API.')
    names = {int(row['category_id']): row['title'] for row in branch([roblox])}
    old = json.loads(OUTPUT.read_text(encoding='utf-8')) if OUTPUT.exists() else {'items': []}
    first_seen = {int(row['id']): row.get('firstSeen') for row in old['items']}
    now = int(time.time())
    items = {}
    unknown = scanned = 0
    for resource in list_resources(token, roblox['category_id']):
        scanned += 1
        price = (resource.get('ListPrice') or {}).get('value', resource.get('price'))
        if price is None and resource.get('is_free') is not True:
            unknown += 1
            continue
        if price is not None and float(price) != 0:
            continue
        identifier = int(resource['resource_id'])
        category = resource.get('Category') or {}
        previews = [resource.get('cover_image_url'), *(resource.get('carousel_image_urls') or [])]
        items[identifier] = {
            'id': identifier, 'title': resource['title'],
            'summary': resource.get('summary') or '',
            'category': names.get(int(resource.get('category_id') or 0), category.get('title') or 'Roblox'),
            'author': (resource.get('Creator') or {}).get('username') or '',
            'url': resource_url(resource),
            'images': list(dict.fromkeys(filter(None, map(image_url, previews))))[:12],
            'firstSeen': first_seen.get(identifier) or now,
        }
    if unknown:
        raise RuntimeError(f'{unknown} anúncios não trouxeram um preço verificável. O catálogo anterior foi preservado.')
    if not items:
        raise RuntimeError(f'Nenhum recurso gratuito apareceu entre {scanned} anúncios. O catálogo anterior foi preservado.')
    output = {'source': 'api', 'items': sorted(items.values(), key=lambda row: (-row['firstSeen'], -row['id']))}
    if old != output:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{scanned} anúncios examinados; {len(items)} recursos gratuitos únicos.')

if __name__ == '__main__':
    credential = os.environ.get('BUILTBYBIT_API_TOKEN')
    if not credential:
        raise SystemExit('Configure o segredo BUILTBYBIT_API_TOKEN neste repositório antes de executar a importação.')
    build(credential.strip())
