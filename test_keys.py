with open('live_hashes.txt', 'r') as f:
    for line in f:
        if '.venv' not in line and '__pycache__' not in line:
            print(repr(line.strip()))
            break
