from fastapi import FastAPI
from engine import Experiment, run

app = FastAPI(title="Aha Stock Quant", docs_url=None, redoc_url=None)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/backtest")
def backtest(request: Experiment):
    return run(request)


if __name__ == "__main__":
    import os
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("QUANT_PORT", "8092")))
