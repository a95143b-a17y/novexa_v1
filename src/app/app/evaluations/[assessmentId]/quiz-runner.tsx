"use client";

import { useEffect, useState, type FormEvent } from "react";

type Option = { id: string; text: string };
type Item = { id: string; prompt: { question: string; options: Option[] }; position: number };
type Result = { attempt: { score: number; maximum_score: number }; percentage: number; corrections: { itemId: string; question: string; selectedOptionId: string | null; selectedOptionText: string | null; correctOptionId: string; correctOptionText: string; correct: boolean; explanation: string }[] };
type Assessment = { title: string; duration_minutes: number; assessment_type: string };

export default function QuizRunner({ assessmentId }: { assessmentId: string }) {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [integritySessionId, setIntegritySessionId] = useState<string | null>(null);
  const [integrityEventCount, setIntegrityEventCount] = useState(0);
  const isSupervisedExam = assessment?.assessment_type === "mock_exam";

  useEffect(() => {
    fetch(`/api/learning/assessments/${assessmentId}`, { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Évaluation indisponible.");
        setAssessment(data.assessment); setItems(data.items || []);
      })
      .catch(cause => setError(cause instanceof Error ? cause.message : "Erreur de chargement."))
      .finally(() => setLoading(false));
  }, [assessmentId]);

  useEffect(() => {
    if (!integritySessionId) return;
    const record = (eventType: string) => {
      setIntegrityEventCount(count => count + 1);
      void fetch(`/api/learning/assessments/${assessmentId}/integrity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ action: "event", sessionId: integritySessionId, eventType })
      }).catch(() => undefined);
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") record("visibility_hidden"); };
    const onBlur = () => record("window_blur");
    const onFullscreen = () => { if (!document.fullscreenElement) record("fullscreen_exit"); };
    const onPageHide = () => record("pagehide");

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [assessmentId, integritySessionId]);

  async function startSupervisedExam() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/learning/assessments/${assessmentId}/integrity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          fullscreenSupported: Boolean(document.documentElement.requestFullscreen),
          visibilityApiSupported: "visibilityState" in document
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de démarrer la session sécurisée.");
      setIntegritySessionId(data.session.id as string);
      if (document.documentElement.requestFullscreen) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          setIntegrityEventCount(count => count + 1);
          void fetch(`/api/learning/assessments/${assessmentId}/integrity`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "event", sessionId: data.session.id, eventType: "fullscreen_unavailable" })
          }).catch(() => undefined);
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erreur au démarrage de l'évaluation.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch(`/api/learning/assessments/${assessmentId}/submit`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ responses: answers })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Correction impossible.");
      if (integritySessionId) {
        await fetch(`/api/learning/assessments/${assessmentId}/integrity`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "finish", sessionId: integritySessionId })
        }).catch(() => undefined);
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen().catch(() => undefined);
      }
      setResult(data);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Erreur de correction."); }
    finally { setBusy(false); }
  }

  if (loading) return <p className="learning-notice">Chargement du quiz…</p>;
  if (error && !assessment) return <p className="learning-notice" role="alert">{error}</p>;

  if (isSupervisedExam && !integritySessionId && !result) {
    return <section className="learning-notice" aria-labelledby="exam-guard-title">
      <p className="auth-eyebrow">NOVEXA EXAM GUARD</p>
      <h2 id="exam-guard-title">Évaluation surveillée</h2>
      <p>Cette évaluation enregistre uniquement certains événements techniques : changement de visibilité de la page, perte de focus, sortie du plein écran et fermeture ou mise en arrière-plan de la page.</p>
      <p><strong>Aucune caméra, aucun microphone, aucune capture d’écran et aucune analyse de frappe ne sont activés.</strong></p>
      <p>Les événements peuvent être examinés par l’équipe pédagogique. Ils ne constituent pas, à eux seuls, une preuve de fraude et ne déclenchent pas de sanction automatique. Le plein écran peut être quitté par les commandes du navigateur ou du système.</p>
      {error && <p role="alert">{error}</p>}
      <button className="lesson-done-button" type="button" disabled={busy} onClick={startSupervisedExam}>
        {busy ? "Préparation de la session…" : "Démarrer l’évaluation"}
      </button>
    </section>;
  }

  if (result) return <div className="quiz-result">
    <h1>{assessment?.title}</h1>
    <div className="quiz-score"><strong>{result.percentage}%</strong><span>{result.attempt.score} bonne(s) réponse(s) sur {result.attempt.maximum_score}</span></div>
    <h2>Correction détaillée</h2>
    {result.corrections.map((correction,index)=><article className="quiz-correction" key={correction.itemId}>
      <p className="learning-course-kicker">QUESTION {index+1}</p><h3>{correction.question}</h3>
      <p className={correction.correct?"quiz-correct":"quiz-incorrect"}>{correction.correct?"Bonne réponse":"Réponse incorrecte"}</p>
      <p>Ta réponse : <strong>{correction.selectedOptionText || "Aucune réponse"}</strong></p>
      <p>Bonne réponse : <strong>{correction.correctOptionText}</strong></p>
      {correction.explanation && <p>{correction.explanation}</p>}
    </article>)}
  </div>;

  return <div>
    <h1>{assessment?.title}</h1>
    <p className="learning-lead">{items.length} question(s) · {assessment?.duration_minutes} minutes conseillées</p>
    {isSupervisedExam && <p className="learning-notice" role="status">EXAM GUARD actif · {integrityEventCount} événement(s) technique(s) signalé(s). Ces signaux ne constituent pas une preuve de fraude.</p>}
    {error && <p className="teacher-error" role="alert">{error}</p>}
    <form className="quiz-form" onSubmit={submit}>
      {items.map((item,index)=><fieldset className="quiz-question" key={item.id}>
        <legend>{index+1}. {item.prompt.question}</legend>
        {item.prompt.options.map(option=><label className={answers[item.id]===option.id?"quiz-option selected":"quiz-option"} key={option.id}>
          <input type="radio" name={item.id} value={option.id} checked={answers[item.id]===option.id} onChange={()=>setAnswers(current=>({...current,[item.id]:option.id}))} />
          <span><b>{option.id}.</b> {option.text}</span>
        </label>)}
      </fieldset>)}
      <button className="lesson-done-button" type="submit" disabled={busy || items.length===0 || items.some(item=>!answers[item.id])}>{busy?"Correction…":"Valider mes réponses"}</button>
    </form>
  </div>;
}
