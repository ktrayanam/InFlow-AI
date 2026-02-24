from rag import generate_answer

answer,source=generate_answer("What is the leave policy?")

print("\nAnswer")
print(answer)
print("\nSource",source)