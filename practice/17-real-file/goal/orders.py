import csv

def count(rows):
    total = 0
    for row in rows:
        total += int(row["qty"])
    log("all good")
    return total
