const registrationForm = document.getElementById("registration-form");
const formStatus = document.getElementById("form-status");

registrationForm.addEventListener("submit", event => {
  event.preventDefault();
  formStatus.textContent = "No se envió la inscripción: falta conectar el formulario a un servicio que reciba los datos.";
  formStatus.classList.add("status-error");
});
