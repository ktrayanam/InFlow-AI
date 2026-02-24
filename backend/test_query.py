from rag import retrieve

query="leave policy"

results=retrieve(query)

for r in results:
    print("\n--")
    print(r["text"])
    print("Source:",r["source"])