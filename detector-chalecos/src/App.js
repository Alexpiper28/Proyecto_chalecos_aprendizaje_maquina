import React, { useRef, useState, useEffect } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { CameraIcon, StopCircleIcon, ArrowUpTrayIcon } from "@heroicons/react/24/solid";

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [detections, setDetections] = useState([]);
  const [imageData, setImageData] = useState(null);
  const [running, setRunning] = useState(false);
  const [stats, setStats] = useState({ con: 0, sin: 0 });

  // 📁 Estados para manejo de modelos
  const [selectedFile, setSelectedFile] = useState(null);
  const [modelName, setModelName] = useState("modelo_entrenado/chaleco_detection/weights/epoch20.pt");

  // Iniciar cámara
  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => { videoRef.current.srcObject = stream; })
      .catch(err => console.error("Error al acceder a cámara:", err));
  }, []);

  // Captura un frame
  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg");
  };

  // Enviar frame al backend
  const detectar = async () => {
    const image = captureFrame().split(",")[1];
    try {
      const res = await axios.post("http://localhost:5000/detect", { image });
      setDetections(res.data.detections);
      setImageData(res.data.image);

      let con = 0, sin = 0;
      res.data.detections.forEach(d => {
        const label = d.label.toLowerCase();
        if (label.includes("sin")) sin++;
        else if (label.includes("chaleco")) con++;
      });

      setStats({ con, sin });

      // 🔄 Actualizar nombre del modelo activo si el backend lo devuelve
      if (res.data.modelo_actual) setModelName(res.data.modelo_actual);

    } catch (error) {
      console.error("Error en detección:", error);
    }
  };

  // Ciclo de detección
  useEffect(() => {
    let interval;
    if (running) interval = setInterval(detectar, 1000);
    return () => clearInterval(interval);
  }, [running]);

  // 📂 Funciones para subir modelo nuevo
  const handleFileChange = (e) => {
    setSelectedFile(e.target.files[0]);
  };

  const uploadModel = async () => {
    if (!selectedFile) return alert("Selecciona un archivo de modelo primero.");
    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await axios.post("http://localhost:5000/upload_model", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      alert(res.data.message);
      if (selectedFile) setModelName(selectedFile.name);
    } catch (err) {
      console.error("Error al subir modelo:", err);
      alert("Error al subir el modelo.");
    }
  };

  // 📡 Consultar modelo activo al iniciar
  useEffect(() => {
    const fetchModelName = async () => {
      try {
        const res = await axios.get("http://localhost:5000/modelo_actual");
        if (res.data.modelo_actual) setModelName(res.data.modelo_actual);
      } catch (err) {
        console.warn("No se pudo obtener el modelo actual:", err);
      }
    };
    fetchModelName();
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Encabezado */}
      <motion.h1
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="text-4xl font-bold text-cyan-400 mb-2"
      >
        🔍 Sistema de Detección de Chalecos
      </motion.h1>
      <p className="text-gray-400 mb-4">Monitoreo inteligente en tiempo real</p>

      {/* 🔧 Carga de modelo */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-slate-800/70 border border-slate-700 rounded-xl p-4 mb-6 shadow-lg flex flex-col items-center"
      >
        <h3 className="text-cyan-300 text-lg font-semibold mb-2">Modelo activo:</h3>
        <p className="text-gray-300 mb-3">{modelName}</p>

        <div className="flex flex-col md:flex-row gap-3 items-center">
          <input
            type="file"
            accept=".pt,.onnx"
            onChange={handleFileChange}
            className="text-sm text-gray-300"
          />
          <button
            onClick={uploadModel}
            className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold py-2 px-4 rounded-lg shadow"
          >
            <ArrowUpTrayIcon className="h-5 w-5" /> Subir nuevo modelo
          </button>
        </div>
      </motion.div>

      {/* Contenedor principal */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", duration: 0.7 }}
        className="bg-slate-800/80 rounded-2xl shadow-lg p-6 w-[90%] max-w-5xl"
      >
        <div className="grid md:grid-cols-2 gap-6">
          {/* Vista de cámara */}
          <div className="relative flex flex-col items-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              width="640"
              height="480"
              className="rounded-xl border border-slate-700 shadow-lg"
            />
            <canvas ref={canvasRef} style={{ display: "none" }} />

            <div className="flex gap-4 mt-4">
              {!running ? (
                <button
                  onClick={() => setRunning(true)}
                  className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold py-2 px-4 rounded-lg shadow"
                >
                  <CameraIcon className="h-5 w-5" /> Iniciar detección
                </button>
              ) : (
                <button
                  onClick={() => setRunning(false)}
                  className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-2 px-4 rounded-lg shadow"
                >
                  <StopCircleIcon className="h-5 w-5" /> Detener
                </button>
              )}
            </div>
          </div>

          {/* Panel de resultados */}
          <div className="bg-slate-900/60 rounded-xl p-4 border border-slate-700 shadow-inner flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-semibold mb-4 text-cyan-300">Resultados</h2>
              {detections.length > 0 ? (
                detections.map((d, i) => (
                  <motion.div
                    key={i}
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className={`p-3 mb-2 rounded-lg flex justify-between ${
                      d.label.toLowerCase().includes("chaleco")
                        ? "bg-green-700/30 text-green-300"
                        : "bg-red-700/30 text-red-300"
                    }`}
                  >
                    <span>{d.label}</span>
                    <span>{(d.confidence * 100).toFixed(1)}%</span>
                  </motion.div>
                ))
              ) : (
                <p className="text-gray-500">Esperando detecciones...</p>
              )}
            </div>

            {/* Estadísticas */}
            <div className="mt-6">
              <h3 className="text-lg text-gray-400 mb-2">Estadísticas</h3>
              <div className="flex justify-between text-sm">
                <div className="bg-green-600/30 px-4 py-2 rounded-lg">
                  Con chaleco: <span className="font-bold">{stats.con}</span>
                </div>
                <div className="bg-red-600/30 px-4 py-2 rounded-lg">
                  Sin chaleco: <span className="font-bold">{stats.sin}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Imagen procesada */}
        {imageData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-6 text-center"
          >
            <h2 className="text-lg text-cyan-400 mb-3">Vista procesada</h2>
            <img
              src={`data:image/jpeg;base64,${imageData}`}
              alt="Detección"
              className="rounded-xl border border-slate-700 shadow-lg mx-auto max-h-[400px]"
            />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}

export default App;
