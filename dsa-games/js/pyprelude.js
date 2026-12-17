/* DSA Adventure — Python prelude shared by the in-browser robot/code lab (Pyodide)
   and the offline answer builder (tools/build.mjs runs it with python3).
   It defines LeetCode helper classes, input/output converters, and a traced runner. */
(function (global) {
  'use strict';
  const PY_PRELUDE = String.raw`
import json, sys, math
from collections import deque

class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next
    def __repr__(self):
        out, cur, n = [], self, 0
        while cur is not None and n < 8:
            out.append(str(cur.val)); cur = cur.next; n += 1
        return "[" + "→".join(out) + ("→…" if cur is not None else "") + "]"

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right
    def __repr__(self):
        return "node(" + str(self.val) + ")"

class Node:
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []
    def __repr__(self):
        return "Node(" + str(self.val) + ")"

class _Loop(Exception):
    pass

_LIMIT = 60000
_ORIG = []

def _ll(a):
    d = cur = ListNode(0)
    for v in a:
        cur.next = ListNode(v); cur = cur.next
    return d.next

def _unll(h):
    out, n = [], 0
    while h is not None and n < 5000:
        out.append(h.val); h = h.next; n += 1
    return out

def _tree(a):
    if not a or a[0] is None: return None
    root = TreeNode(a[0]); q = [root]; i, k = 0, 1
    while i < len(q) and k < len(a):
        node = q[i]; i += 1
        for side in ("left", "right"):
            if k >= len(a): break
            v = a[k]; k += 1
            if v is not None:
                ch = TreeNode(v); setattr(node, side, ch); q.append(ch)
    return root

def _untree(root):
    out, q, i = [], [root], 0
    while i < len(q) and i < 5000:
        n = q[i]; i += 1
        if n is None:
            out.append(None); continue
        out.append(n.val); q.append(n.left); q.append(n.right)
    while out and out[-1] is None: out.pop()
    return out

def _graph(adj):
    _ORIG.clear()
    if not adj: return None
    nodes = [Node(i + 1) for i in range(len(adj))]
    for i, nb in enumerate(adj):
        nodes[i].neighbors = [nodes[j - 1] for j in nb]
    _ORIG.extend(nodes)
    return nodes[0]

def _ungraph(node):
    if node is None: return []
    seen, order, i = {id(node)}, [node], 0
    while i < len(order):
        for nb in order[i].neighbors:
            if id(nb) not in seen:
                seen.add(id(nb)); order.append(nb)
        i += 1
    orig = {id(n) for n in _ORIG}
    if any(id(n) in orig for n in order):
        return "not a copy: these are the original nodes"
    size = max(n.val for n in order)
    adj = [[] for _ in range(size)]
    for n in order:
        adj[n.val - 1] = [nb.val for nb in n.neighbors]
    return adj

def _clean(v):
    if isinstance(v, float):
        if math.isinf(v): return "inf" if v > 0 else "-inf"
        if math.isnan(v): return "nan"
        return round(v, 5)
    if isinstance(v, bool) or v is None or isinstance(v, (int, str)): return v
    if isinstance(v, (list, tuple, deque)): return [_clean(x) for x in v]
    if isinstance(v, (set, frozenset)): return sorted(_clean(x) for x in v)
    if isinstance(v, dict): return {str(k): _clean(x) for k, x in v.items()}
    if isinstance(v, ListNode): return _unll(v)
    if isinstance(v, TreeNode): return _untree(v)
    return repr(v)

def _key(v):
    return json.dumps(v, sort_keys=True)

def _topo(order, n, pre):
    if order == []: return []
    if not isinstance(order, list) or sorted(order) != list(range(n)): return order
    pos = {c: i for i, c in enumerate(order)}
    return "valid order" if all(pos[b] < pos[a] for a, b in pre) else order

def _post(kind, res, real, args):
    if kind == "_": return res
    if kind == "ll": return _unll(res)
    if kind == "tree": return _untree(res)
    if kind == "graph": return _ungraph(res)
    if kind == "@0": return real[0]
    if kind == "sort": return sorted(_clean(res), key=_key) if isinstance(res, list) else res
    if kind == "sort2":
        if not isinstance(res, list): return res
        return sorted([sorted(_clean(x), key=_key) if isinstance(x, list) else x for x in res], key=_key)
    if kind == "topo": return _topo(_clean(res), args[0], args[1])
    raise ValueError("unknown output kind " + kind)

_IN = {"_": lambda a: a, "ll": _ll, "tree": _tree, "graph": _graph, "lls": lambda a: [_ll(x) for x in a]}

def _call(ns, fname, args, conv):
    ins, _, outs = conv.partition(">")
    kinds = [k for k in ins.split(",") if k]
    if kinds == ["ops"]:
        ops, params = args
        obj = ns[ops[0]](*params[0])
        res = [None]
        for op, p in zip(ops[1:], params[1:]):
            res.append(_clean(getattr(obj, op)(*p)))
        return res
    if kinds == ["codec"]:
        c = ns[fname]()
        return _untree(c.deserialize(c.serialize(_tree(args[0]))))
    real = [_IN[kinds[i] if i < len(kinds) else "_"](a) for i, a in enumerate(args)]
    res = ns[fname](*real)
    for kind in (outs or "_").split("|"):
        res = _post(kind, res, real, args)
    return res

def _short(v):
    try:
        if isinstance(v, float) and math.isinf(v): s = "∞" if v > 0 else "-∞"
        elif isinstance(v, deque): s = "deque(" + repr(list(v)) + ")"
        elif isinstance(v, dict) and len(v) > 0 and all(isinstance(x, dict) for x in v.values()): s = "{" + ", ".join(repr(k) + ": {…}" for k in v) + "}"
        else: s = repr(v)
    except Exception:
        s = "?"
    return s if len(s) <= 46 else s[:44] + "…"

def _snap(loc):
    out = {}
    for k, v in loc.items():
        if k.startswith("__") or callable(v) or type(v).__name__ == "module": continue
        if k == "self":
            for a, b in getattr(v, "__dict__", {}).items():
                out["self." + a] = _short(b)
            continue
        out[k] = _short(v)
    return out

def __robot(src, fname, args_json, conv, trace):
    ns = {"__name__": "__robot__", "ListNode": ListNode, "TreeNode": TreeNode, "Node": Node}
    steps, count = [], [0]
    def tr(frame, ev, arg):
        if frame.f_code.co_filename != "<robot>": return None
        if ev == "line":
            count[0] += 1
            if count[0] > _LIMIT: raise _Loop()
            if trace and len(steps) < 260:
                steps.append([frame.f_lineno, _snap(frame.f_locals)])
        return tr
    try:
        code = compile(src, "<robot>", "exec")
    except SyntaxError as e:
        return json.dumps({"ok": False, "error": "SyntaxError: " + str(e.msg), "line": e.lineno, "steps": []})
    try:
        exec(code, ns)
        if fname not in ns:
            return json.dumps({"ok": False, "error": "missing", "steps": []})
        args = json.loads(args_json)
        sys.settrace(tr)
        try:
            res = _call(ns, fname, args, conv)
        finally:
            sys.settrace(None)
        return json.dumps({"ok": True, "value": _clean(res), "steps": steps, "count": count[0]})
    except _Loop:
        return json.dumps({"ok": False, "error": "loop", "steps": steps})
    except RecursionError:
        return json.dumps({"ok": False, "error": "recursion", "steps": steps})
    except Exception as e:
        tb, line = e.__traceback__, None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == "<robot>": line = tb.tb_lineno
            tb = tb.tb_next
        return json.dumps({"ok": False, "error": type(e).__name__ + ": " + str(e), "line": line, "steps": steps})
`;
  global.PY_PRELUDE = PY_PRELUDE;
  if (typeof module !== 'undefined') module.exports = PY_PRELUDE;
})(typeof window !== 'undefined' ? window : globalThis);
