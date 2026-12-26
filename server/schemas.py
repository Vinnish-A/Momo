import re
from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

def clip(s, n):
    s = '' if s is None else str(s).strip()
    s = s.replace('\n', ' ').replace('\r', ' ')
    return ''.join(list(s)[:n])


# ---------- 陪伴榜(board.py): progress from the page. Numbers and the nickname only, never chat text ----------
BOARD_TITLE = '赤石英雄'   # the 图鉴 title (site/data/dex.json "title"); the only one the board accepts


class BoardProgress(BaseModel):
    pid: str = Field(..., pattern=r'^[A-Za-z0-9_-]{16,40}$')
    ev: Literal['tick', 'stage', 'ending', 'kick', 'name', 'gift', 'leave'] = 'tick'
    name: str = ''
    pen_named: bool = False
    avatar: str = ''                # one of the nickname dialog's preset keys

    @model_validator(mode='before')
    @classmethod
    def _original_offer(cls, data):
        if isinstance(data, dict) and data.get('pen_named') and data.get('name') != clip(data.get('name'), 16):
            return dict(data, pen_named=False)
        return data

    @field_validator('avatar', mode='before')
    @classmethod
    def _av(cls, v):
        v = str(v or '')
        return v if re.fullmatch(r'[a-z0-9_]{1,16}', v) and v not in ('zaima', 'her', 'host', 'momo', 'yehang', 'zhishi', 'xiaoman', 'n27', 'emptydoor') else ''
    watch_add: float = 0.0          # visible minutes since the last report (the server caps it by elapsed time)
    stage: int = 0
    ending: str = ''
    kicks: int = 0
    cocoa_add: int = 0
    title: str | None = None        # 图鉴称号: only the exact title is kept; anything else is '' (= none); absent = unchanged

    @field_validator('title', mode='before')
    @classmethod
    def _t(cls, v):
        if v is None: return None
        return v if v == BOARD_TITLE else ''

    @field_validator('name', mode='before')
    @classmethod
    def _nm(cls, v): return clip(v, 16)

    @field_validator('watch_add', mode='before')
    @classmethod
    def _w(cls, v):
        try: return max(0.0, min(15.0, float(v)))
        except Exception: return 0.0

    @field_validator('stage', mode='before')
    @classmethod
    def _s(cls, v):
        try: return max(0, min(6, int(v)))
        except Exception: return 0

    @field_validator('ending', mode='before')
    @classmethod
    def _e(cls, v): return v if v in ('A', 'B', 'C', 'OMEGA') else ''   # C：后端还要对过 regs 才认（board.progress）

    @field_validator('kicks', mode='before')
    @classmethod
    def _k(cls, v):
        try: return max(0, min(99, int(v)))
        except Exception: return 0

    @field_validator('cocoa_add', mode='before')
    @classmethod
    def _c(cls, v):
        try: return max(0, min(5, int(v)))
        except Exception: return 0


class BoardForget(BaseModel):
    sid: str | None = Field(None,pattern=r'^[A-Za-z0-9_-]{8,48}$')
    pid: str = Field(..., pattern=r'^[A-Za-z0-9_-]{16,40}$')
