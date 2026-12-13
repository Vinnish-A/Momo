"""Read the project's API settings from config/secrets.toml at runtime. Never print what these return."""
import os, tomllib

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'config', 'secrets.toml')


def _cfg():
    eff_path = os.environ.get('MOMO_SECRETS_PATH') or PATH
    with open(eff_path, 'rb') as f:
        return tomllib.load(f)


def load():
    """GPT Image: (base_url, [keys])."""
    c = _cfg()['image']
    return c['base_url'], list(c['api_keys'])


def load_llm():
    """DeepSeek for the v5 backend: (base_url, api_key, model)."""
    c = _cfg()['llm']
    return c['base_url'], c['api_key'], c['model']


def load_minimax():
    """MiniMax (international): (base_url, api_key)."""
    c = _cfg()['minimax']
    return c['base_url'], c['api_key']


def load_admin():
    """Admin panel login: dict(user, salt(b64), iters, key(b64 PBKDF2-SHA256 of the password)). No plaintext."""
    c = _cfg()['admin']
    return {'user': c['user'], 'salt': c['salt'], 'iters': int(c['iters']), 'key': c['key']}
