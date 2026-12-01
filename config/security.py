from pwdlib import PasswordHash

hasher = PasswordHash.recommended()

def Password_hasher(password: str):
    return hasher.hash(password)

def Password_verification(plain_pass: str, hashed_pass: str):
    return hasher.verify(plain_pass, hashed_pass)

