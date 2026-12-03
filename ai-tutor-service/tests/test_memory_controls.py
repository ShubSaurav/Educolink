from app.memory.service import (
    clear_all_memory,
    create_memory_item,
    delete_memory_item,
    is_memory_enabled,
    list_memory_items,
    retrieve_related_memories,
    set_memory_enabled,
    update_memory_item,
)


def test_memory_crud_and_disable_controls(isolated_db):
    sid = "stu_mem_ctrl"
    assert is_memory_enabled(sid, db=isolated_db) is True

    # Create
    m1 = create_memory_item(sid, "doubt", "DSA", "Explain Binary Search mid overflow", db=isolated_db)
    assert m1 is not None
    assert len(list_memory_items(sid, db=isolated_db)) == 1

    # Edit / Correct + Mark resolved
    updated = update_memory_item(sid, m1["id"], summary="Binary Search uses low + (high-low)//2", status="resolved", db=isolated_db)
    assert updated is not None
    assert updated["status"] == "resolved"
    assert "low + (high-low)//2" in updated["summary"]

    # Disable memory -> auto-writes & retrieval stop cleanly
    set_memory_enabled(sid, False, db=isolated_db)
    assert is_memory_enabled(sid, db=isolated_db) is False
    blocked = create_memory_item(sid, "doubt", "DSA", "Should not be stored while disabled", db=isolated_db, respect_opt_out=True)
    assert blocked is None
    assert retrieve_related_memories(sid, "Binary Search", db=isolated_db) == []

    # Re-enable and test delete & clear all
    set_memory_enabled(sid, True, db=isolated_db)
    m2 = create_memory_item(sid, "mistake", "DSA", "Off by one in high = mid - 1", db=isolated_db)
    assert delete_memory_item(sid, m1["id"], db=isolated_db) is True
    assert len(list_memory_items(sid, db=isolated_db)) == 1
    assert clear_all_memory(sid, db=isolated_db) == 1
    assert list_memory_items(sid, db=isolated_db) == []
