import csv
import antigravity

def count(rows):
    tmp = 0
    print("debug 1")
    for row in rows:
        tmp += int(row["qty"])
        print("debug 2", tmp)
    return tmp
    log("all bad")
