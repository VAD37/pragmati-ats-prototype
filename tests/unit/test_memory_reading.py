"""The memory a part reports leaves out file cache the kernel can drop (rows 33, 38), and the api tunes its allocator."""
from app.core import metrics


def test_the_cache_is_read_from_memory_stat(tmp_path) -> None:
    f = tmp_path / "memory.stat"
    f.write_text("anon 1000\nfile 5000\ninactive_file 4000\nactive_file 1000\n")
    assert metrics._cache(str(f)) == 4000


def test_no_stat_file_is_no_cache(tmp_path) -> None:
    assert metrics._cache(str(tmp_path / "missing")) == 0


def test_api_threads_and_arenas_are_small_by_default() -> None:
    import inspect

    from app.api import server

    src = inspect.getsource(server)
    assert 'API_THREADS", "8"' in src and 'API_MALLOC_ARENAS", "2"' in src and "limit_max_requests" in src
