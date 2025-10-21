from flask import Flask, request, jsonify
from ultralytics import YOLO
import cv2
import numpy as np
import base64
import os
from werkzeug.utils import secure_filename
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # Permitir acceso desde React (frontend)

# === Configuración ===
MODELOS_DIR = "modelos_subidos"
os.makedirs(MODELOS_DIR, exist_ok=True)  # Crea la carpeta si no existe

# === Cargar modelo inicial ===
modelo_path = "modelos_entrenados/epoch20.pt"
model = YOLO(modelo_path)
modelo_actual = modelo_path


# === Función para cambiar de modelo ===
def cargar_modelo(filepath):
    """Carga un nuevo modelo YOLO desde la ruta especificada."""
    global model, modelo_actual
    try:
        model = YOLO(filepath)
        modelo_actual = filepath
        print(f"✅ Modelo cargado correctamente: {filepath}")
        return True
    except Exception as e:
        print(f"❌ Error al cargar modelo: {e}")
        return False


# === Endpoint de detección ===
@app.route("/detect", methods=["POST"])
def detect():
    data = request.json
    img_data = base64.b64decode(data["image"])
    npimg = np.frombuffer(img_data, np.uint8)
    frame = cv2.imdecode(npimg, cv2.IMREAD_COLOR)

    # Realizar detección con el modelo activo
    results = model(frame, verbose=False)
    annotated = results[0].plot()

    _, buffer = cv2.imencode(".jpg", annotated)
    encoded_image = base64.b64encode(buffer).decode("utf-8")

    detections = []
    for box in results[0].boxes:
        conf = float(box.conf[0])
        cls = int(box.cls[0])
        label = results[0].names[cls]
        detections.append({"label": label, "confidence": conf})

    return jsonify({
        "detections": detections,
        "image": encoded_image,
        "modelo_actual": os.path.basename(modelo_actual)
    })


# === Endpoint para subir y cambiar de modelo ===
@app.route("/upload_model", methods=["POST"])
def upload_model():
    if 'file' not in request.files:
        return jsonify({"error": "No se envió ningún archivo"}), 400

    file = request.files['file']
    filename = secure_filename(file.filename)
    filepath = os.path.join(MODELOS_DIR, filename)
    file.save(filepath)

    # Cargar nuevo modelo
    if cargar_modelo(filepath):
        return jsonify({"message": f"Modelo '{filename}' cargado y activo."})
    else:
        return jsonify({"error": "Error al cargar el modelo."}), 500


# === Endpoint opcional para saber qué modelo está activo ===
@app.route("/modelo_actual", methods=["GET"])
def get_modelo_actual():
    return jsonify({"modelo_actual": os.path.basename(modelo_actual)})

@app.route("/", methods=["GET"])
def home():
    return """
    <h1>Servidor de detección de chalecos funcionando correctamente ✅</h1>
    <p>Usa las rutas disponibles:</p>
    <ul>
        <li><b>POST</b> /detect → para enviar imágenes y detectar chalecos<>
        <li><b>POST</b> /upload_model → para subir un nuevo modelo YOLO</li>
        <li><b>GET</b> /modelo_actual → para consultar el modelo actual</li>
    </ul>
    """

# === Iniciar servidor ===
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
