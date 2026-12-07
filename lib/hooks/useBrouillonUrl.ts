"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Un champ de saisie dont la valeur vit aussi dans l'adresse, sans que la
 * frappe ne réécrive l'adresse à chaque touche.
 *
 * Le champ garde son brouillon ; l'adresse ne reçoit la valeur qu'après une
 * courte pause. Si l'adresse change sans lui (bouton retour, lien), le
 * brouillon suit. Une valeur qui n'est pas encore celle de l'adresse n'écrase
 * donc jamais ce que la personne est en train de taper.
 */
export function useBrouillonUrl(
  valeurUrl: string,
  enregistrer: (valeur: string) => void,
  delaiMs = 300,
) {
  const [brouillon, setBrouillon] = useState(valeurUrl)
  const dernier = useRef(valeurUrl)
  const enregistrerRef = useRef(enregistrer)
  enregistrerRef.current = enregistrer

  // L'adresse a changé de l'extérieur (retour arrière, lien) : le brouillon suit.
  useEffect(() => {
    if (valeurUrl !== dernier.current) {
      dernier.current = valeurUrl
      setBrouillon(valeurUrl)
    }
  }, [valeurUrl])

  useEffect(() => {
    if (brouillon === dernier.current) return
    const minuterie = window.setTimeout(() => {
      dernier.current = brouillon
      enregistrerRef.current(brouillon)
    }, delaiMs)
    return () => window.clearTimeout(minuterie)
  }, [brouillon, delaiMs])

  return [brouillon, setBrouillon] as const
}
